import { Context } from 'hono'
import { Bindings } from '../../bindings'
import { getCravatar } from '../../utils/getAvatar'
import { decodePostSlug, getAllSlugFormats, escapeLikePattern } from '../../utils/decodePostSlug'

export const getComments = async (c: Context<{ Bindings: Bindings }>) => {
  const rawPostSlug = c.req.query('post_slug') || ''
  const postSlug = decodePostSlug(rawPostSlug)
  const parsedPage = parseInt(c.req.query('page') || '1', 10)
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : 1
  const parsedLimit = parseInt(c.req.query('limit') || '20', 10)
  const limit = Number.isFinite(parsedLimit) && parsedLimit >= 1 ? Math.min(Math.floor(parsedLimit), 50) : 20
  const nested = c.req.query('nested') !== 'false'
  const avatar_prefix = c.req.query('avatar_prefix')
  const siteId = c.req.query('site_id')
  const offset = (page - 1) * limit

  if (!postSlug) return c.json({ message: "post_slug is required" }, 400)

  let slugList: string[] = [postSlug]
  try {
    const url = new URL(postSlug)
    const origin = url.origin
    const path = url.pathname || '/'
    if (path === '/') {
      const withSlash = origin + '/'
      const withoutSlash = origin
      slugList = Array.from(new Set([withSlash, withoutSlash]))
    } else {
      const hasTrailingSlash = path.endsWith('/')
      const withSlash = origin + (hasTrailingSlash ? path : path + '/')
      const withoutSlash = origin + (hasTrailingSlash ? path.slice(0, -1) : path)
      slugList = Array.from(new Set([withSlash, withoutSlash]))
    }
  } catch {
    const path = postSlug.split('?')[0].split('#')[0]
    if (path === '/' || path === '') {
      slugList = ['/']
    } else {
      const hasTrailingSlash = path.endsWith('/')
      const withSlash = hasTrailingSlash ? path : path + '/'
      const withoutSlash = hasTrailingSlash ? path.slice(0, -1) : path
      slugList = Array.from(new Set([withSlash, withoutSlash]))
    }
  }

  try {
    const allSlugFormats = new Set<string>()
    for (const s of slugList) {
      for (const format of getAllSlugFormats(s)) {
        allSlugFormats.add(format)
      }
    }
    const equalSlugs = Array.from(allSlugFormats)
    
    const whereParts: string[] = []
    if (equalSlugs.length === 1) {
      whereParts.push('post_slug = ?')
    } else if (equalSlugs.length > 1) {
      const placeholders = equalSlugs.map(() => '?').join(', ')
      whereParts.push(`post_slug IN (${placeholders})`)
    }
    const whereClause =
      whereParts.length > 0
        ? `(${whereParts.join(' OR ')})`
        : '1=1'
    
    let finalWhereClause = `status = "approved" AND ${whereClause}`
    const bindParams: unknown[] = [...equalSlugs]

    if (siteId) {
      finalWhereClause += ' AND site_id = ?'
      bindParams.push(siteId)
    }

    const query = `
      SELECT id, name, email, url, content_text as contentText,
             content_html as contentHtml, created, parent_id as parentId,
             post_slug as postSlug, post_url as postUrl, priority, COALESCE(likes, 0) as likes
      FROM Comment
      WHERE ${finalWhereClause}
      ORDER BY priority DESC, created DESC
    `
    
    const [commentsResult, settingsRows] = await Promise.all([
      c.env.LITECWD_DB.prepare(query).bind(...bindParams).all(),
      c.env.LITECWD_DB.prepare('SELECT key, value FROM Settings WHERE key IN (?, ?, ?)')
        .bind('comment_admin_email', 'admin_notify_email', 'comment_avatar_prefix')
        .all<{ key: string; value: string }>()
        .catch(() => null)
    ]);

    const results = commentsResult.results;
    let adminEmail: string | null = null;
    let configuredAvatarPrefix: string | null = null;
    if (settingsRows && Array.isArray(settingsRows.results)) {
      const commentEmailRow = settingsRows.results.find(
        (row) => row.key === 'comment_admin_email'
      );
      const legacyEmailRow = settingsRows.results.find(
        (row) => row.key === 'admin_notify_email'
      );
      adminEmail = commentEmailRow?.value || legacyEmailRow?.value || null;
      configuredAvatarPrefix =
        settingsRows.results.find((row) => row.key === 'comment_avatar_prefix')?.value || null;
    }

    // 头像前缀：显式参数优先，其次后台配置，最后 gravatar 默认。
    // 前端因此不必等 /api/config/comments 回来就能取列表（两个请求可并行）。
    const avatarPrefix = avatar_prefix || configuredAvatarPrefix || undefined;

    // 2. 批量处理头像并格式化
    // 显式列出返回字段：email 只在本函数内用于算头像/判管理员，不随响应下发。
    const allComments = await Promise.all(results.map(async (row: any): Promise<any> => ({
      id: row.id,
      name: row.name,
      url: row.url,
      contentText: row.contentText,
      contentHtml: row.contentHtml,
      created: row.created,
      parentId: row.parentId,
      postSlug: row.postSlug,
      postUrl: row.postUrl,
      priority: row.priority,
      likes: row.likes,
      avatar: await getCravatar(row.email, row.name, avatarPrefix),
      isAdmin: !!adminEmail && row.email === adminEmail,
      replies: []
    })))

    // 3. 处理嵌套逻辑（扁平化：2级往后的回复都放在根评论的 replies 中）
    if (nested) {
      const commentMap = new Map()
      const rootComments: any[] = []

      // 建立评论映射
      allComments.forEach(comment => commentMap.set(comment.id, comment))

      // 找出所有根评论
      allComments.forEach(comment => {
        if (!comment.parentId) {
          rootComments.push(comment)
        }
      })

      // 为每个非根评论找到其根评论，并添加 replyToAuthor 字段
      allComments.forEach(comment => {
        if (comment.parentId) {
          // 获取直接父评论的作者名
          const parentComment = commentMap.get(comment.parentId)
          if (parentComment) {
            comment.replyToAuthor = parentComment.name
          }

          // 向上查找根评论
          let rootId = comment.parentId
          let current = commentMap.get(rootId)
          while (current && current.parentId) {
            rootId = current.parentId
            current = commentMap.get(rootId)
          }

          // 将回复添加到根评论的 replies 中
          const rootComment = commentMap.get(rootId)
          if (rootComment && !rootComment.parentId) {
            rootComment.replies.push(comment)
          }
        }
      })

      // 对每个根评论的 replies 按时间正序排列
      rootComments.forEach(root => {
        root.replies.sort((a: any, b: any) =>
          a.created - b.created
        )
      })

      // 对根评论进行分页
      // 对匿名读者是公共内容，让浏览器/CDN 短暂缓存：翻页、返回上一页都几乎零延迟
      c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120')
      const paginatedData = rootComments.slice(offset, offset + limit)
      return c.json({
        data: paginatedData,
        pagination: {
          page,
          limit,
          total: Math.ceil(rootComments.length / limit),
          totalCount: allComments.length,
        }
      })
    } else {
      // 非嵌套逻辑直接分页
      c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120')
      const paginatedData = allComments.slice(offset, offset + limit)
      return c.json({
        data: paginatedData,
        pagination: {
          page,
          limit,
          total: Math.ceil(allComments.length / limit),
          totalCount: allComments.length,
        }
      })
    }
  } catch (e: any) {
    return c.json({ message: e.message }, 500)
  }
}
