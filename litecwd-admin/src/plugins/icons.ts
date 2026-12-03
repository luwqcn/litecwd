import type { App } from 'vue';
import {
  PhAirplay,
  PhChartBar,
  PhChatCircleDots,
  PhDatabase,
  PhDotsThreeVertical,
  PhDownloadSimple,
  PhEye,
  PhEyeSlash,
  PhGear,
  PhGlobeSimple,
  PhMoon,
  PhSquaresFour,
  PhSun,
  PhTextIndent,
  PhThumbsUp,
  PhTrash,
  PhX,
} from '@phosphor-icons/vue';

// 只注册模板里实际用到的图标。
// 之前 app.use(PhosphorIcons) 会把全部 1512 个图标塞进主包（约 5 MB）。
const icons = {
  PhAirplay,
  PhChartBar,
  PhChatCircleDots,
  PhDatabase,
  PhDotsThreeVertical,
  PhDownloadSimple,
  PhEye,
  PhEyeSlash,
  PhGear,
  PhGlobeSimple,
  PhMoon,
  PhSquaresFour,
  PhSun,
  PhTextIndent,
  PhThumbsUp,
  PhTrash,
  PhX,
};

export function registerIcons(app: App) {
  for (const [name, component] of Object.entries(icons)) {
    app.component(name, component);
  }
}
