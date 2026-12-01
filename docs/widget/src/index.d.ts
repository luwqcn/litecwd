export interface LiteCWDCommentsConfig {
  /**
   * Selector or DOM element to mount the widget
   */
  el: string | HTMLElement;
  
  /**
   * Base URL of the LiteCWD Comments API
   */
  apiBaseUrl: string;
  
  /**
   * Site ID for multi-site support
   */
  siteId?: string;
  
  /**
   * Current post slug (defaults to window.location.pathname)
   */
  postSlug?: string;
  
  /**
   * Current post title (defaults to document.title)
   */
  postTitle?: string;
  
  /**
   * Current post URL (defaults to window.location.href)
   */
  postUrl?: string;
  
  /**
   * Widget theme
   * @default 'light'
   */
  theme?: 'light' | 'dark' | string;
  
  /**
   * Comments per page
   * @default 20
   */
  pageSize?: number;
  
  /**
   * Widget language
   * @default 'auto'
   */
  lang?: 'zh-CN' | 'zh-TW' | 'en-US' | 'auto' | string;
  
  /**
   * Optional custom CSS URL, injected into the shadow root after the built-in styles.
   * The widget ships with a warm, blog-friendly look out of the box, so this is only
   * needed when you want to override it.
   */
  customCssUrl?: string;

  /**
   * Enable/Disable per-message likes
   * @default true
   */
  enableCommentLike?: boolean;

  /**
   * Enable/Disable image lightbox
   */
  enableImageLightbox?: boolean;

  /**
   * Placeholder text for the message textarea
   * @default '雁过留痕...'
   */
  commentPlaceholder?: string;

  /**
   * Custom OwO emotion JSON for the emotion picker. Empty values hide the emotion button.
   */
  emotionJson?: string | Record<string, unknown>;

}

export class LiteCWDComments {
  constructor(config: LiteCWDCommentsConfig);
  
  /**
   * Mount the widget to the DOM
   */
  mount(): void;
  
  /**
   * Unmount the widget and clean up
   */
  unmount(): void;
  
  /**
   * Update widget configuration
   * @param newConfig Partial configuration to update
   */
  updateConfig(newConfig: Partial<LiteCWDCommentsConfig>): void;
  
  /**
   * Get current configuration
   */
  getConfig(): LiteCWDCommentsConfig;
}

export default LiteCWDComments;
