"use client";

import React from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Play,
  Sparkles,
  Store,
  X,
} from "lucide-react";

export interface TutorialProgress {
  hasBuiltExtra: boolean;
  hasInspectedShop: boolean;
  hasSettledDay: boolean;
}

interface GuideStep {
  title: string;
  badge: string;
  body: string;
  actionHint: string;
  done?: (p: TutorialProgress) => boolean;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: "欢迎来到晴空商店街",
    badge: "1 / 5 · 认识街区",
    body: "这是一座属于你的 3D 海滨商业浮岛。巴士站每天都会送来大批逛街镇民，拖动草地可平移视角，滚轮或右上角按钮可缩放近看每栋建筑。",
    actionHint: "提示：店铺只有紧邻连通巴士站的「石板步行街」，客人才会走进来消费。",
  },
  {
    title: "铺路并在街边开一家新店",
    badge: "2 / 5 · 建造与联动",
    body: "点底部建筑栏里的「独立书店」（或其他店铺），再点紧邻石板步行街的绿色草地即可建成。把书店摆在咖啡馆旁，还能立刻触发「文艺街区 +25%」联动加成！",
    actionHint: "实操目标：在空草地上新建任意 1 栋建筑或铺设步行街",
    done: (p) => p.hasBuiltExtra,
  },
  {
    title: "点击店铺：招募店员与调价",
    badge: "3 / 5 · 精细经营",
    body: "点击街上任意一家已建店铺，右侧会弹出经营面板。看到右上角「+」排队提示时招入新店员（最多 3 人）；晴雨或消费潮时，可切换亲民 / 标准 / 精品三档定价。",
    actionHint: "实操目标：点击街上任意一家店铺查看经营面板",
    done: (p) => p.hasInspectedShop,
  },
  {
    title: "日结收钱，向 10×10 全岛扩建",
    badge: "4 / 5 · 结算与扩地",
    body: "布局完毕后点击右上角橙红色「营业结算」，即可收取今日净利、刷新明日天气并免费领取 +2 庆典券。资金或庆典券充足后，点外围草地或左侧「扩地块」解锁 8×8 与 10×10 全岛！",
    actionHint: "实操目标：点击右上角「营业结算」完成第 1 天经营",
    done: (p) => p.hasSettledDay,
  },
  {
    title: "免费庆典阁与多账号独立存档",
    badge: "5 / 5 · 进阶玩法",
    body: "点击左侧「庆典阁」，用日常免费积累的庆典券举办烟花祭（当日游客 ×1.85）、解锁「晴空大钟楼」与切换黄昏/樱花天色。点击右上角账号按钮支持 TapTap 官方一键登录与独立存档切换。",
    actionHint: "随时点击顶部「指南」图标即可重新查看新手教程，祝你生意兴隆！",
  },
];

export function TownGuideTour({
  open,
  step,
  progress,
  onStepChange,
  onClose,
}: {
  open: boolean;
  step: number;
  progress: TutorialProgress;
  onStepChange: (nextStep: number) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const safeIdx = Math.max(0, Math.min(GUIDE_STEPS.length - 1, step));
  const cur = GUIDE_STEPS[safeIdx];
  const isDone = cur.done ? cur.done(progress) : false;
  const isLast = safeIdx === GUIDE_STEPS.length - 1;

  const StepIcon =
    safeIdx === 0
      ? Compass
      : safeIdx === 1
      ? Store
      : safeIdx === 2
      ? BookOpen
      : safeIdx === 3
      ? Play
      : Sparkles;

  return (
    <div className="pointer-events-auto fixed left-3 top-[104px] z-30 w-[296px] max-w-[calc(100vw-24px)] rounded-2xl border border-[#8E7559]/80 bg-[#FFFBF2]/96 p-3.5 shadow-[0_12px_28px_rgba(45,35,24,0.2)] backdrop-blur-md sm:left-[76px] sm:w-[320px]">
      <div className="flex items-center justify-between gap-2 border-b border-[#E5D7BF] pb-2">
        <div className="flex items-center gap-1.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#FCECC8] text-[#9C6514]">
            <StepIcon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[11px] font-black tracking-wide text-[#9C6514]">
            掌柜新手教程 · {cur.badge}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="跳过教程"
          className="rounded-lg p-1 text-[#7A6A5B] hover:bg-[#EFE6D6]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Step progress dots */}
      <div className="mt-2 flex gap-1">
        {GUIDE_STEPS.map((s, idx) => (
          <button
            key={s.title}
            type="button"
            onClick={() => onStepChange(idx)}
            className={`h-1.5 flex-1 rounded-full transition-all ${
              idx === safeIdx
                ? "bg-[#D96548]"
                : idx < safeIdx
                ? "bg-[#4A945B]"
                : "bg-[#E5D7BF]"
            }`}
          />
        ))}
      </div>

      <div className="mt-2.5 space-y-2">
        <h4 className="text-sm font-black text-[#3A2D22]">{cur.title}</h4>
        <p className="text-xs leading-relaxed text-[#5B4D40]">{cur.body}</p>

        <div
          className={`flex items-start gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
            isDone
              ? "border-[#8AC497] bg-[#EAF7ED] text-[#246334]"
              : "border-[#E5D7BF] bg-[#F7F0E2] text-[#6E5E4F]"
          }`}
        >
          {isDone && (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2A7B4F]" />
          )}
          <span>{isDone ? "已达成当前步骤实操，点「下一步」继续！" : cur.actionHint}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] font-semibold text-[#8C7D6E] hover:text-[#4E3E30]"
        >
          跳过引导
        </button>

        <div className="flex items-center gap-1.5">
          {safeIdx > 0 && (
            <button
              type="button"
              onClick={() => onStepChange(safeIdx - 1)}
              className="flex items-center gap-0.5 rounded-xl border border-[#D4C2A5] bg-[#F7F0E2] px-2.5 py-1.5 text-[11px] font-bold text-[#4E3E30] hover:bg-[#EFE5D2]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              上一步
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isLast) onClose();
              else onStepChange(safeIdx + 1);
            }}
            className="flex items-center gap-0.5 rounded-xl border border-[#9E4530] bg-gradient-to-b from-[#E5795D] to-[#CC593E] px-3 py-1.5 text-[11px] font-black text-white shadow-sm hover:brightness-105"
          >
            {isLast ? "开始经营" : "下一步"}
            {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
