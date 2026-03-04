import React, { useState, useEffect, useRef } from "react";
import { Mic, Shield, Settings, Keyboard } from "lucide-react";
import { usePermissions } from "../hooks/usePermissions";
import PermissionCard from "./ui/permission-card";
import { toast } from "sonner";

const SettingsPanel = ({ onClose, onHotkeyChange }) => {
  const showAlert = (alert) => {
    toast(alert.title, {
      description: alert.description,
      duration: 4000,
    });
  };

  const {
    micPermissionGranted,
    accessibilityPermissionGranted,
    requestMicPermission,
    testAccessibilityPermission,
  } = usePermissions(showAlert);

  // 快捷键设置状态
  const [currentHotkey, setCurrentHotkey] = useState('CommandOrControl+Shift+Space');
  const [isRecordingHotkey, setIsRecordingHotkey] = useState(false);
  const [pendingHotkey, setPendingHotkey] = useState('');
  const recordingRef = useRef(false);

  // 加载当前热键
  useEffect(() => {
    const loadHotkey = async () => {
      if (window.electronAPI) {
        const saved = await window.electronAPI.getSetting('hotkey', 'CommandOrControl+Shift+Space');
        if (saved) setCurrentHotkey(saved);
      }
    };
    loadHotkey();
  }, []);

  // 格式化热键显示
  const formatHotkey = (raw) => {
    if (!raw) return '';
    return raw
      .replace('CommandOrControl', navigator.platform.includes('Mac') ? '⌘' : 'Ctrl')
      .replace('Shift', '⇧')
      .replace('Alt', '⌥')
      .replace('Space', '空格')
      .replace(/\+/g, ' + ');
  };

  // 将 KeyboardEvent 转为 Electron 热键字符串
  const eventToHotkeyString = (e) => {
    const parts = [];
    if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    const key = e.key;
    if (!['Control', 'Meta', 'Shift', 'Alt'].includes(key)) {
      parts.push(key === ' ' ? 'Space' : key.length === 1 ? key.toUpperCase() : key);
    }
    return parts.length >= 2 ? parts.join('+') : '';
  };

  const startRecordingHotkey = () => {
    setIsRecordingHotkey(true);
    setPendingHotkey('');
    recordingRef.current = true;
  };

  const cancelRecordingHotkey = () => {
    setIsRecordingHotkey(false);
    setPendingHotkey('');
    recordingRef.current = false;
  };

  const handleKeyDown = (e) => {
    if (!recordingRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const combo = eventToHotkeyString(e);
    if (combo) setPendingHotkey(combo);
  };

  const handleKeyUp = (e) => {
    if (!recordingRef.current) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const saveHotkey = async () => {
    if (!pendingHotkey) return;
    try {
      // 注销旧热键
      await window.electronAPI.unregisterHotkey(currentHotkey);
      // 注册新热键
      const result = await window.electronAPI.registerHotkey(pendingHotkey);
      if (result && result.success) {
        await window.electronAPI.setSetting('hotkey', pendingHotkey);
        setCurrentHotkey(pendingHotkey);
        if (onHotkeyChange) onHotkeyChange(pendingHotkey);
        toast.success(`快捷键已更新为 ${formatHotkey(pendingHotkey)}`);
      } else {
        // 注册失败则恢复旧热键
        await window.electronAPI.registerHotkey(currentHotkey);
        toast.error('快捷键注册失败，可能与其他应用冲突');
      }
    } catch (err) {
      await window.electronAPI.registerHotkey(currentHotkey);
      toast.error('快捷键保存失败');
    }
    setIsRecordingHotkey(false);
    setPendingHotkey('');
    recordingRef.current = false;
  };


  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* 标题栏 */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-3">
            <Settings className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900 chinese-title">设置</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <span className="text-gray-500 text-xl">×</span>
          </button>
        </div>

        {/* 内容区域 */}
        <div className="p-6 space-y-8">
          {/* 快捷键部分 */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 chinese-title flex items-center gap-2">
              <Keyboard className="w-5 h-5 text-blue-600" />
              快捷键设置
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              设置触发录音的全局快捷键。
            </p>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-700">当前快捷键</span>
                <span className="text-sm font-mono bg-white border border-gray-200 rounded px-3 py-1 text-blue-700">
                  {formatHotkey(currentHotkey)}
                </span>
              </div>

              {!isRecordingHotkey ? (
                <button
                  onClick={startRecordingHotkey}
                  className="w-full py-2 px-4 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
                >
                  录制新快捷键
                </button>
              ) : (
                <div
                  className="border-2 border-dashed border-blue-400 rounded-lg p-4 text-center outline-none"
                  tabIndex={0}
                  autoFocus
                  onKeyDown={handleKeyDown}
                  onKeyUp={handleKeyUp}
                >
                  {pendingHotkey ? (
                    <div>
                      <p className="text-sm text-gray-500 mb-2">检测到快捷键：</p>
                      <p className="text-lg font-mono font-semibold text-blue-700 mb-3">
                        {formatHotkey(pendingHotkey)}
                      </p>
                      <div className="flex gap-2 justify-center">
                        <button
                          onClick={saveHotkey}
                          className="py-1.5 px-4 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 transition-colors"
                        >
                          保存
                        </button>
                        <button
                          onClick={cancelRecordingHotkey}
                          className="py-1.5 px-4 bg-gray-200 text-gray-700 rounded-lg text-sm hover:bg-gray-300 transition-colors"
                        >
                          取消
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm text-blue-600 animate-pulse">请按下快捷键组合...</p>
                      <p className="text-xs text-gray-400 mt-1">需要包含修饰键（⌘ / Ctrl / ⇧ / ⌥）</p>
                      <button
                        onClick={cancelRecordingHotkey}
                        className="mt-3 py-1 px-3 bg-gray-200 text-gray-600 rounded text-xs hover:bg-gray-300 transition-colors"
                      >
                        取消
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 权限部分 */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 chinese-title">
              权限管理
            </h3>
            <p className="text-sm text-gray-600 mb-6">
              测试和管理应用权限，确保麦克风和辅助功能正常工作。
            </p>
            
            <div className="space-y-4">
              <PermissionCard
                icon={Mic}
                title="麦克风权限"
                description="录制语音所需的权限"
                granted={micPermissionGranted}
                onRequest={requestMicPermission}
                buttonText="测试麦克风"
              />

              <PermissionCard
                icon={Shield}
                title="辅助功能权限"
                description="自动粘贴文本所需的权限"
                granted={accessibilityPermissionGranted}
                onRequest={testAccessibilityPermission}
                buttonText="测试权限"
              />
            </div>
          </div>

          {/* 应用信息部分 */}
          <div className="border-t pt-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 chinese-title">
              关于蛐蛐
            </h3>
            <div className="bg-gradient-to-r from-blue-50 to-green-50 p-4 rounded-lg">
              <p className="text-sm text-gray-700 mb-2">
                🎤 <strong>蛐蛐 (QuQu)</strong> - 基于FunASR和AI的中文语音转文字应用
              </p>
              <p className="text-xs text-gray-600">
                • 高精度中文语音识别<br/>
                • AI智能文本优化<br/>
                • 实时语音处理<br/>
                • 隐私保护设计
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;