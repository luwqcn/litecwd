import * as echarts from 'echarts/core';
import { LineChart, PieChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

// 只注册后台实际用到的图表类型，避免把整个 echarts（约 1 MB）打进包里
echarts.use([LineChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer]);

export type EChartsType = echarts.ECharts;
export type EChartsOption = echarts.EChartsCoreOption;
export const { init, graphic } = echarts;

export default echarts;
