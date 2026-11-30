import {baziPro} from './bazi-pro.mjs';

/* 把「出生资料」转成排盘内核接受的 solar 输入。
 * v1.4.0 从 console-engine 抽出：多案例对照（group.mjs）也要走同一条归一化，
 * 两处各写一份必然漂移——尤其是晚子时归日、时间未知按正午这两条边界，
 * 一旦不一致，同一个人在两处会排出不同的盘。 */
export function solarInput(birth,bazi=baziPro({birth})){
 const [Y,M,D]=bazi.info.solar.split('-').map(Number);
 const h=birth.timeUnknown?12:birth.h,mi=birth.timeUnknown?0:birth.mi;
 return {...birth,Y,M,D,h,mi,dateStr:bazi.info.solar,calendar:'solar',dayBoundaryAt2300:birth.lateZishi!=='current-day'};
}
