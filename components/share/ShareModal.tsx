'use client';

import { useState, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X, Copy, Check, Wifi, Globe, Info, Plus, Trash2,
  CheckCircle, XCircle, ExternalLink, Play, Square,
  Settings, RefreshCw, Download
} from 'lucide-react';
import { EXPIRY_OPTIONS } from '@/lib/constants';
import type { ExpiryOption } from '@/types';

interface ShareModalProps {
  onClose: () => void;
}

interface NetworkInfo {
  localIp: string | null;
  port: number;
}

interface TunnelStatus {
  ngrok: {
    installed: boolean;
    path: string | null;
    running: boolean;
    url: string | null;
  };
  cloudflared: {
    installed: boolean;
    path: string | null;
    running: boolean;
    url: string | null;
  };
}

interface TunnelConfig {
  ngrok?: {
    authtoken?: string;
    domain?: string;
  };
  cloudflared?: {
    tunnelId?: string;
    credentialsFile?: string;
  };
}

interface PublicUrlPreset {
  id: string;
  name: string;
  url: string;
}

export default function ShareModal({ onClose }: ShareModalProps) {
  const [expiry, setExpiry] = useState<ExpiryOption>(0);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [tunnelStatus, setTunnelStatus] = useState<TunnelStatus | null>(null);
  const [publicUrl, setPublicUrl] = useState('');
  const [activeTab, setActiveTab] = useState<'lan' | 'public'>('lan');
  const [presets, setPresets] = useState<PublicUrlPreset[]>([]);
  const [newPresetName, setNewPresetName] = useState('');
  const [showAddPreset, setShowAddPreset] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [config, setConfig] = useState<TunnelConfig>({});
  const [activeTunnel, setActiveTunnel] = useState<'ngrok' | 'cloudflared' | null>(null);

  const fetchTunnelStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/tunnel?action=status');
      const data = await response.json();
      if (data.success) {
        setTunnelStatus(data);
        if (data.ngrok?.running && data.ngrok?.url) {
          setPublicUrl(data.ngrok.url);
          setActiveTunnel('ngrok');
        } else if (data.cloudflared?.running && data.cloudflared?.url) {
          setPublicUrl(data.cloudflared.url);
          setActiveTunnel('cloudflared');
        }
      }
    } catch (error) {
      console.error('Failed to fetch tunnel status:', error);
    }
  }, []);

  const fetchConfig = useCallback(async () => {
    try {
      const response = await fetch('/api/tunnel?action=config');
      const data = await response.json();
      if (data.success && data.config) {
        setConfig(data.config);
      }
    } catch (error) {
      console.error('Failed to fetch config:', error);
    }
  }, []);

  useEffect(() => {
    const fetchNetworkInfo = async () => {
      try {
        const response = await fetch('/api/network');
        const data = await response.json();
        if (data.success) {
          setNetworkInfo(data);
        }
      } catch (error) {
        console.error('Failed to fetch network info:', error);
      }
    };
    fetchNetworkInfo();
    fetchTunnelStatus();
    fetchConfig();
    const storedPresets = localStorage.getItem('publicUrlPresets');
    if (storedPresets) {
      setPresets(JSON.parse(storedPresets));
    }
    const storedPublicUrl = localStorage.getItem('publicShareUrl');
    if (storedPublicUrl) {
      setPublicUrl(storedPublicUrl);
    }
  }, [fetchTunnelStatus, fetchConfig]);


  useEffect(() => {
    const generateUrl = () => {
      let baseUrl = '';
      if (activeTab === 'public' && publicUrl) {
        baseUrl = publicUrl;
      } else if (networkInfo?.localIp) {
        baseUrl = http:// + ${networkInfo.localIp}:;
      } else {
        baseUrl = window.location.origin;
      }
      let url = ${baseUrl}/gallery;
      if (activeTab === 'public') {
        url += '?readonly=true';
      }
      if (expiry > 0) {
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + expiry);
        const separator = url.includes('?') ? '&' : '?';
        url += ${separator}expiry=;
      }
      setShareUrl(url);
    };
    generateUrl();
  }, [expiry, networkInfo, publicUrl, activeTab]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleStartTunnel = async (tool) => {
    setLoading(tool);
    try {
      const port = networkInfo?.port || 3000;
      const response = await fetch('/api/tunnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start', tool, port }),
      });
      const data = await response.json();
      if (data.success && data.url) {
        setPublicUrl(data.url);
        setActiveTunnel(tool);
        localStorage.setItem('publicShareUrl', data.url);
      } else {
        alert(data.error || '启动失败');
      }
      await fetchTunnelStatus();
    } catch (error) {
      console.error('Failed to start tunnel:', error);
      alert('启动失败');
    } finally {
      setLoading(null);
    }
  };

  const handleStopTunnel = async (tool) => {
    setLoading('stop');
    try {
      await fetch('/api/tunnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'stop', tool }),
      });
      if (tool === 'all' || tool === activeTunnel) {
        setActiveTunnel(null);
      }
      await fetchTunnelStatus();
    } catch (error) {
      console.error('Failed to stop tunnel:', error);
    } finally {
      setLoading(null);
    }
  };

  const handleSaveConfig = async () => {
    try {
      await fetch('/api/tunnel', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      setShowConfig(false);
    } catch (error) {
      console.error('Failed to save config:', error);
    }
  };

  const handleSavePreset = () => {
    if (!newPresetName.trim() || !publicUrl.trim()) return;
    const newPreset = {
      id: Date.now().toString(),
      name: newPresetName.trim(),
      url: publicUrl.trim(),
    };
    const updatedPresets = [...presets, newPreset];
    setPresets(updatedPresets);
    localStorage.setItem('publicUrlPresets', JSON.stringify(updatedPresets));
    setNewPresetName('');
    setShowAddPreset(false);
  };

  const handleDeletePreset = (id) => {
    const updatedPresets = presets.filter((p) => p.id !== id);
    setPresets(updatedPresets);
    localStorage.setItem('publicUrlPresets', JSON.stringify(updatedPresets));
  };

  const handleSelectPreset = (preset) => {
    setPublicUrl(preset.url);
    localStorage.setItem('publicShareUrl', preset.url);
  };

  const getShareTypeLabel = () => {
    if (activeTab === 'public' && publicUrl) {
      return { icon: Globe, text: '公网分享', desc: '任何设备都可访问' };
    }
    return { icon: Wifi, text: '局域网分享', desc: '同一WiFi下可访问' };
  };

  const shareType = getShareTypeLabel();
  const ShareIcon = shareType.icon;

  const renderToolStatus = (
    tool,
    name,
  ) => {
    const status = tunnelStatus?.[tool];
    const isActive = activeTunnel === tool;
    const isLoading = loading === tool;
    return (
      <div
        className={p-3 rounded-lg border }
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-900 dark:text-gray-100">
              {name}
            </span>
            {status?.installed ? (
              <span className="text-xs px-1.5 py-0.5 rounded bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-400">
                已安装
              </span>
            ) : (
              <span className="text-xs px-1.5 py-0.5 rounded bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
                未安装
              </span>
            )}
          </div>
          {status?.running && (
            <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              运行中
            </span>
          )}
        </div>
        {status?.installed ? (
          <div className="flex gap-2">
            {status?.running ? (
              <button
                onClick={() => handleStopTunnel(tool)}
                disabled={loading !== null}
                className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 bg-red-500 text-white rounded-lg text-sm hover:bg-red-600 disabled:opacity-50"
              >
                {loading === 'stop' ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <Square size={14} />
                )}
                停止
              </button>
            ) : (
              <button
                onClick={() => handleStartTunnel(tool)}
                disabled={loading !== null}
                className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 bg-primary text-white rounded-lg text-sm hover:bg-primary/90 disabled:opacity-50"
              >
                {isLoading ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <Play size={14} />
                )}
                {isLoading ? '启动中...' : '启动'}
              </button>
            )}
          </div>
        ) : (
          <a
            href={
              tool === 'ngrok'
                ? 'https://ngrok.com/download'
                : 'https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/'
            }
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1 px-3 py-1.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm hover:bg-gray-300 dark:hover:bg-gray-600"
          >
            <Download size={14} />
            下载安装
          </a>
        )}
      </div>
    );
  };


  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            分享影集
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchTunnelStatus}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
              title="刷新状态"
            >
              <RefreshCw size={16} />
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
            >
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('lan')}
              className={lex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors }
            >
              <Wifi size={16} className="inline mr-1" />
              局域网
            </button>
            <button
              onClick={() => setActiveTab('public')}
              className={lex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors }
            >
              <Globe size={16} className="inline mr-1" />
              公网
            </button>
          </div>
          {activeTab === 'public' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  内网穿透工具
                </span>
                <button
                  onClick={() => setShowConfig(!showConfig)}
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 flex items-center gap-1"
                >
                  <Settings size={14} />
                  配置
                </button>
              </div>
              {renderToolStatus('ngrok', 'ngrok')}
              {renderToolStatus('cloudflared', 'Cloudflare Tunnel')}
              {showConfig && (
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      ngrok Auth Token（可选）
                    </label>
                    <input
                      type="password"
                      value={config.ngrok?.authtoken || ''}
                      onChange={(e) =>
                        setConfig({ ...config, ngrok: { ...config.ngrok, authtoken: e.target.value } })
                      }
                      placeholder="输入 ngrok authtoken..."
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      ngrok 域名（付费专属）
                    </label>
                    <input
                      type="text"
                      value={config.ngrok?.domain || ''}
                      onChange={(e) =>
                        setConfig({ ...config, ngrok: { ...config.ngrok, domain: e.target.value } })
                      }
                      placeholder="your-domain.ngrok.io"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                    />
                  </div>
                  <button
                    onClick={handleSaveConfig}
                    className="w-full py-1.5 bg-primary text-white rounded-lg text-sm hover:bg-primary/90"
                  >
                    保存配置
                  </button>
                </div>
              )}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  公网访问地址
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={publicUrl}
                    onChange={(e) => setPublicUrl(e.target.value)}
                    placeholder="https://your-domain.com"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                  />
                  <button
                    onClick={() => localStorage.setItem('publicShareUrl', publicUrl)}
                    className="px-3 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm hover:bg-gray-200 dark:hover:bg-gray-600"
                    title="保存为默认"
                  >
                    <CheckCircle size={16} />
                  </button>
                </div>
              </div>
              {presets.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    常用地址收藏
                  </label>
                  <div className="space-y-1">
                    {presets.map((preset) => (
                      <div
                        key={preset.id}
                        className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded-lg group"
                      >
                        <button onClick={() => handleSelectPreset(preset)} className="flex-1 text-left">
                          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{preset.name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{preset.url}</p>
                        </button>
                        <button
                          onClick={() => handleDeletePreset(preset.id)}
                          className="p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {showAddPreset ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="输入备注名称"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
                    autoFocus
                  />
                  <button onClick={handleSavePreset} className="px-3 py-2 bg-primary text-white rounded-lg text-sm">
                    保存
                  </button>
                  <button
                    onClick={() => setShowAddPreset(false)}
                    className="px-3 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowAddPreset(true)}
                  className="flex items-center gap-1 text-sm text-primary hover:text-primary/80"
                >
                  <Plus size={14} />
                  收藏当前地址
                </button>
              )}
              <button
                onClick={() => setShowGuide(!showGuide)}
                className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
              >
                <Info size={14} />
                {showGuide ? '收起使用说明' : '展开使用说明'}
              </button>
              {showGuide && (
                <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-3 text-xs text-gray-600 dark:text-gray-400 space-y-3">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100 mb-1">ngrok</p>
                    <code className="block bg-gray-100 dark:bg-gray-800 p-2 rounded text-xs overflow-x-auto">
                      ngrok http 3000
                    </code>
                    <p className="mt-1">安装后在终端运行命令，获取临时 HTTPS URL</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100 mb-1">Cloudflare Tunnel（推荐）</p>
                    <code className="block bg-gray-100 dark:bg-gray-800 p-2 rounded text-xs overflow-x-auto">
                      cloudflared tunnel --url http://localhost:3000
                    </code>
                    <p className="mt-1">无需注册，一键启动，稳定可靠</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100 mb-1">frp</p>
                    <code className="block bg-gray-100 dark:bg-gray-800 p-2 rounded text-xs overflow-x-auto">
                      frp http -l 3000
                    </code>
                    <p className="mt-1">需要有 frp 服务器，适合有自建服务器的用户</p>
                  </div>
                </div>
              )}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              分享链接有效期
            </label>
            <select
              value={expiry}
              onChange={(e) => setExpiry(Number(e.target.value) as ExpiryOption)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm"
            >
              {EXPIRY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-3">
              <ShareIcon size={16} className="text-gray-600 dark:text-gray-400" />
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {shareType.text}
              </p>
            </div>
            <div className="inline-block p-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg">
              <QRCodeSVG value={shareUrl} size={180} level="H" />
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{shareType.desc}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">复制链接</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={shareUrl}
                readOnly
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-sm"
              />
              <button
                onClick={handleCopy}
                className={px-4 py-2 rounded-lg font-medium transition-colors }
              >
                {copied ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-3 text-xs text-gray-500 dark:text-gray-400 space-y-1">
            <div className="flex items-start gap-1">
              <Info size={12} className="mt-0.5 flex-shrink-0" />
              <p>
                {activeTab === 'lan'
                  ? '局域网分享：确保访问设备与服务器在同一WiFi下'
                  : '公网分享：点击上方启动按钮自动开启内网穿透'}
              </p>
              {activeTunnel && (
                <p className="text-green-600 dark:text-green-400">
                  状态：{activeTunnel === 'ngrok' ? 'ngrok' : 'Cloudflare Tunnel'} 已启动
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
