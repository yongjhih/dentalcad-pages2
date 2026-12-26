import React, { useState } from 'react';
import type { ArchBiometrics, CameraPreset, Locale, OcclusogramStats } from '@/core/types';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Bot, ExternalLink, Plus, Send, Sparkles } from 'lucide-react';

interface AskAiDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: Locale;
  caseTitle: string;
  biometrics: ArchBiometrics;
  occlusogramStats: OcclusogramStats | null;
  onExecuteViewerAction: (action: {
    camera?: CameraPreset;
    occlusogram?: boolean;
    photoProjection?: boolean;
    openStroke?: number;
  }) => void;
}

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mcpActionUrl?: string;
}

const MCP_PAGE_URL = 'https://yongjhih.github.io/dentalcad-pages2/mcp.html';

export const AskAiDrawer: React.FC<AskAiDrawerProps> = ({
  open,
  onOpenChange,
  locale,
  caseTitle,
  biometrics,
  occlusogramStats,
  onExecuteViewerAction,
}) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        locale === 'zh-TW'
          ? `已連線本機臨床工作站上下文（${caseTitle}）。您可以詢問牙弓指標、咬合平衡、即時切換視角，或點擊下方按鈕一鍵註冊 MCP Pages 到本機 ai-proxy。`
          : `Connected to live local workstation context (${caseTitle}). Ask about arch biometrics, occlusal balance, trigger live viewport actions, or connect this site to your local ai-proxy MCP relay.`,
      mcpActionUrl: `https://yongjhih.github.io/ai-proxy/dashboard#add-url=${encodeURIComponent(MCP_PAGE_URL)}`,
    },
  ]);

  const handleSend = (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query) return;
    setInput('');

    const lower = query.toLowerCase();
    let reply = '';
    let mcpActionUrl: string | undefined;

    if (lower.includes('mcp') || lower.includes('ai-proxy') || lower.includes('connect')) {
      reply =
        locale === 'zh-TW'
          ? '本網站支援靜態 WebMCP（mcp.html），無需後端即可透過本地 ai-proxy 中繼呼叫案例分析與 3D 畫面控制工具。'
          : 'This static site exposes WebMCP tools at mcp.html with vendored web/*.mjs modules. Use the one-click button below to register with your local ai-proxy relay (port 8788).';
      mcpActionUrl = `https://yongjhih.github.io/ai-proxy/dashboard#add-url=${encodeURIComponent(MCP_PAGE_URL)}`;
    } else if (lower.includes('open') || lower.includes('張口') || lower.includes('bite')) {
      onExecuteViewerAction({ openStroke: 0.35, occlusogram: true, camera: 'iso' });
      reply = `Opened mandible to 35% stroke in Isometric view with Live Occlusogram enabled. Min clearance: ${occlusogramStats?.minClearanceMm.toFixed(2) ?? '—'} mm.`;
    } else if (lower.includes('photo') || lower.includes('貼圖')) {
      onExecuteViewerAction({ photoProjection: true, openStroke: 0.25, camera: 'front' });
      reply = 'Enabled 5-view clinical photo 3D projection with slight 25% open-bite inspection.';
    } else {
      reply = `Biometrics for ${caseTitle}: U3–U3 ${biometrics.upperInterCanineMm} mm, U6–U6 ${biometrics.upperInterMolarMm} mm, Overjet ${biometrics.overjetMm} mm, Overbite ${biometrics.overbiteMm} mm, Midline Δ ${biometrics.midlineDeviationMm} mm.${
        occlusogramStats
          ? ` Occlusogram: Min ${occlusogramStats.minClearanceMm} mm, Contact ${occlusogramStats.contactAreaMm2} mm², Balance L ${occlusogramStats.leftPercent}% / R ${occlusogramStats.rightPercent}%.`
          : ''
      }`;
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: query },
      { id: `a-${Date.now() + 1}`, role: 'assistant', text: reply, mcpActionUrl },
    ]);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full max-w-md flex-col gap-3 p-4">
        <SheetHeader className="p-0">
          <div className="flex items-center gap-2">
            <Bot className="size-4 text-primary" />
            <SheetTitle className="text-sm font-bold">
              DentalCAD Ask AI · WebMCP Assistant
            </SheetTitle>
            <Badge variant="secondary" className="font-mono text-[10px]">
              LOCAL RELAY
            </Badge>
          </div>
          <SheetDescription className="text-xs">
            Zero-PHI local clinical analysis &amp; live 3D viewport control via BroadcastChannel + ai-proxy.
          </SheetDescription>
        </SheetHeader>

        <Alert className="py-2">
          <Sparkles className="size-4" />
          <AlertTitle className="text-xs font-bold">MCP Pages Integration</AlertTitle>
          <AlertDescription className="flex flex-col gap-1.5 text-[11px]">
            <span>
              Run <code className="font-mono">npx ai-proxy add {MCP_PAGE_URL}</code> or connect in one click:
            </span>
            <div className="flex gap-1.5">
              <Button
                size="xs"
                variant="default"
                render={
                  <a
                    href={`https://yongjhih.github.io/ai-proxy/dashboard#add-url=${encodeURIComponent(MCP_PAGE_URL)}`}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
                nativeButton={false}
              >
                <Plus data-icon="inline-start" />
                {locale === 'zh-TW' ? '一鍵新增到 local ai-proxy' : 'Add to local ai-proxy'}
              </Button>
              <Button
                size="xs"
                variant="outline"
                render={<a href="./mcp.html" target="_blank" rel="noreferrer" />}
                nativeButton={false}
              >
                <ExternalLink data-icon="inline-start" />
                Open mcp.html
              </Button>
            </div>
          </AlertDescription>
        </Alert>

        {/* Quick Clinical Action Prompts */}
        <div className="flex flex-wrap gap-1">
          {[
            'Summarize arch biometrics',
            'Open bite + Occlusogram',
            'Enable 5-view photo projection',
            'Connect MCP ai-proxy',
          ].map((q) => (
            <Button key={q} size="xs" variant="outline" onClick={() => handleSend(q)}>
              {q}
            </Button>
          ))}
        </div>

        {/* Message List */}
        <div className="flex flex-1 flex-col gap-2 overflow-y-auto border border-border bg-muted/30 p-2">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col gap-1.5 border p-2 text-xs ${
                m.role === 'user'
                  ? 'ml-6 border-primary/40 bg-accent text-accent-foreground'
                  : 'mr-4 border-border bg-card text-foreground'
              }`}
            >
              <span className="font-mono text-[9px] font-bold text-muted-foreground uppercase">
                {m.role === 'user' ? 'Clinician' : 'DentalCAD AI'}
              </span>
              <p className="leading-relaxed">{m.text}</p>
              {m.mcpActionUrl && (
                <Button
                  size="xs"
                  variant="outline"
                  className="w-fit"
                  render={<a href={m.mcpActionUrl} target="_blank" rel="noreferrer" />}
                  nativeButton={false}
                >
                  <Plus data-icon="inline-start" />
                  {locale === 'zh-TW' ? '一鍵新增到 local ai-proxy' : 'Connect to local ai-proxy'}
                </Button>
              )}
            </div>
          ))}
        </div>

        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              locale === 'zh-TW'
                ? '輸入臨床問題或指令（例如：張口並開啟熱力圖）...'
                : 'Ask clinical biometrics or command viewer...'
            }
            className="h-8 text-xs"
          />
          <Button type="submit" size="sm">
            <Send data-icon="inline-start" />
            Send
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
};
