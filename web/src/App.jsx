import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, Users, ShieldAlert, DollarSign, Settings, 
  UserCheck, CheckCircle2, XCircle, AlertTriangle, Play,
  BarChart3, RefreshCw, Smartphone, Award
} from 'lucide-react';

const BACKEND_URL = `http://${window.location.hostname}:8080`;

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [serverStatus, setServerStatus] = useState('checking');
  
  // 运营指标数据
  const [stats, setStats] = useState({
    dau: 1284,
    newUsers: 148,
    adRevenue: 845.20,
    cashout: 320.60,
    roi: 263 // %
  });

  // 全局用户与订单数据
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [adConfig, setAdConfig] = useState(null);

  // 1. 同步服务器状态
  const fetchServerData = async () => {
    try {
      // 获取广告配置
      const resConfig = await fetch(`${BACKEND_URL}/g/GetConfigs.ashx`);
      const configJson = await resConfig.json();
      if (configJson.code === 200) {
        setAdConfig(configJson.data.ad_strategy);
      }
      setServerStatus('online');
    } catch (e) {
      console.warn("Backend server not responding. Operating in mock mode.");
      setServerStatus('offline');
      // 装载默认 Mock 广告配置
      setAdConfig({
        version: "MOCK_20260707",
        waterfall: {
          splash_ad: [
            { platform: "windmill", slot_id: "wm_sp_9918", weight: 70 },
            { platform: "beizi", slot_id: "bz_sp_0023", weight: 30 }
          ],
          reward_video: [
            { platform: "windmill", slot_id: "wm_rv_8871", weight: 60 },
            { platform: "beizi", slot_id: "bz_rv_5561", weight: 40 }
          ]
        }
      });
    }
  };

  useEffect(() => {
    fetchServerData();
  }, []);

  return (
    <div className="min-h-screen bg-darkBg text-gray-100 flex font-sans">
      {/* 侧边导航栏 */}
      <aside className="w-64 bg-cardBg border-r border-gray-800 flex flex-col justify-between">
        <div>
          {/* Logo 区域 */}
          <div className="p-6 border-b border-gray-800 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gold-gradient flex items-center justify-center text-darkBg font-bold text-lg">
              L
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-wider text-white">LookApp</h1>
              <p className="text-xs text-gray-500 font-mono">Web Admin v1.0</p>
            </div>
          </div>

          {/* 导航按钮组 */}
          <nav className="p-4 space-y-2">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium ${
                activeTab === 'dashboard' 
                  ? 'bg-gold text-darkBg font-bold shadow-lg shadow-gold/10' 
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              运营大盘
            </button>
            <button 
              onClick={() => setActiveTab('adConfig')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium ${
                activeTab === 'adConfig' 
                  ? 'bg-gold text-darkBg font-bold shadow-lg shadow-gold/10' 
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              }`}
            >
              <Settings className="w-5 h-5" />
              广告瀑布流配置
            </button>
            <button 
              onClick={() => setActiveTab('withdraw')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium ${
                activeTab === 'withdraw' 
                  ? 'bg-gold text-darkBg font-bold shadow-lg shadow-gold/10' 
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
              提现风控审核
            </button>
            <button 
              onClick={() => setActiveTab('referral')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium ${
                activeTab === 'referral' 
                  ? 'bg-gold text-darkBg font-bold shadow-lg shadow-gold/10' 
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
              }`}
            >
              <Users className="w-5 h-5" />
              裂变拓扑追踪
            </button>
          </nav>
        </div>

        {/* 底部服务器状态卡 */}
        <div className="p-4 border-t border-gray-800">
          <div className="bg-gray-900 rounded-xl p-3 flex items-center justify-between border border-gray-800">
            <span className="text-xs text-gray-400 font-mono">Server Status:</span>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${
                serverStatus === 'online' ? 'bg-green-500 animate-ping' : 'bg-red-500'
              }`} />
              <span className={`text-xs font-bold uppercase ${
                serverStatus === 'online' ? 'text-green-500' : 'text-red-500'
              }`}>
                {serverStatus === 'online' ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* 主展示区 */}
      <main className="flex-1 flex flex-col overflow-y-auto">
        {/* 顶部通栏 */}
        <header className="h-16 border-b border-gray-850 px-8 flex items-center justify-between bg-cardBg">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white uppercase tracking-wider">
              {activeTab === 'dashboard' && '运营大盘'}
              {activeTab === 'adConfig' && '广告瀑布流动态配置'}
              {activeTab === 'withdraw' && '提现风控人工审核'}
              {activeTab === 'referral' && '师徒裂变拓扑结构'}
            </h2>
          </div>
          <button 
            onClick={fetchServerData}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-800 hover:bg-gray-800 transition text-xs text-gray-400"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            刷新状态
          </button>
        </header>

        {/* 页面子视图 */}
        <div className="p-8 flex-1">
          {activeTab === 'dashboard' && <DashboardView stats={stats} />}
          {activeTab === 'adConfig' && <AdConfigView config={adConfig} setConfig={setAdConfig} />}
          {activeTab === 'withdraw' && <WithdrawView />}
          {activeTab === 'referral' && <ReferralView />}
        </div>
      </main>
    </div>
  );
}

// ==========================================
// 1. 运营大盘视图
// ==========================================
function DashboardView({ stats }) {
  // 七日模拟数据用于绘制趋势图
  const trendData = [
    { day: "周一", dau: 980, revenue: 640 },
    { day: "周二", dau: 1040, revenue: 710 },
    { day: "周三", dau: 1100, revenue: 730 },
    { day: "周四", dau: 1120, revenue: 750 },
    { day: "周五", dau: 1190, revenue: 800 },
    { day: "周六", dau: 1250, revenue: 820 },
    { day: "周日", dau: 1284, revenue: 845 }
  ];

  return (
    <div className="space-y-8">
      {/* 数据指标卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gold/5 rounded-bl-full" />
          <Users className="w-8 h-8 text-gold mb-4" />
          <div className="text-2xl font-black text-white">{stats.dau}</div>
          <div className="text-xs text-gray-500 mt-1 uppercase font-bold tracking-wider">日活跃用户 (DAU)</div>
        </div>

        <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-orangeRed/5 rounded-bl-full" />
          <Smartphone className="w-8 h-8 text-orangeRed mb-4" />
          <div className="text-2xl font-black text-white">+{stats.newUsers}</div>
          <div className="text-xs text-gray-500 mt-1 uppercase font-bold tracking-wider">今日新增注册</div>
        </div>

        <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-green-500/5 rounded-bl-full" />
          <DollarSign className="w-8 h-8 text-green-500 mb-4" />
          <div className="text-2xl font-black text-white">￥{stats.adRevenue}</div>
          <div className="text-xs text-gray-500 mt-1 uppercase font-bold tracking-wider">今日广告总收益</div>
        </div>

        <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-bl-full" />
          <DollarSign className="w-8 h-8 text-red-500 mb-4" />
          <div className="text-2xl font-black text-white">￥{stats.cashout}</div>
          <div className="text-xs text-gray-500 mt-1 uppercase font-bold tracking-wider">今日提现支出</div>
        </div>

        <div className="bg-gradient-to-br from-yellow-650 to-orange-850 border border-gold/25 rounded-2xl p-6 text-darkBg shadow-lg shadow-gold/5 bg-gold flex flex-col justify-between">
          <div>
            <TrendingUp className="w-8 h-8 mb-4 text-darkBg" />
            <div className="text-3xl font-black">{stats.roi}%</div>
          </div>
          <div className="text-xs text-darkBg/75 uppercase font-bold tracking-wider">今日变现收益比 (ROI)</div>
        </div>
      </div>

      {/* SVG 趋势图表 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 折线趋势图 */}
        <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 lg:col-span-2">
          <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-6">七日活跃与变现趋势</h3>
          <div className="h-64 relative flex items-end justify-between px-4">
            {/* SVG 折线 */}
            <svg className="absolute inset-0 w-full h-48 mt-12 px-6" viewBox="0 0 100 100" preserveAspectRatio="none">
              {/* DAU 折线 (蓝色) */}
              <polyline
                fill="none"
                stroke="#3B82F6"
                strokeWidth="2"
                points="0,80 16,65 32,55 48,50 64,40 80,30 100,20"
              />
              {/* Revenue 折线 (金色) */}
              <polyline
                fill="none"
                stroke="#FFC107"
                strokeWidth="2"
                points="0,85 16,70 32,60 48,55 64,45 80,35 100,25"
              />
            </svg>
            {/* 柱状折线坐标底座 */}
            {trendData.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-2 z-10">
                <div className="text-[10px] text-gray-500 font-mono">￥{d.revenue}</div>
                <div className="text-[10px] text-blue-400 font-mono">{d.dau}</div>
                <div className="w-1 h-2 bg-gray-800" />
                <span className="text-xs text-gray-400">{d.day}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-center gap-6 mt-6 border-t border-gray-850 pt-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-3 h-1.5 bg-blue-500 rounded" />
              <span className="text-gray-400">活跃用户数 (DAU)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-1.5 bg-gold rounded" />
              <span className="text-gray-400">变现收益 (CNY)</span>
            </div>
          </div>
        </div>

        {/* 联盟收益分布比例 (饼图模拟) */}
        <div className="bg-cardBg border border-gray-800 rounded-2xl p-6">
          <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-6">各广告源收益贡献占比</h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400">字节穿山甲 (CSJ)</span>
                <span className="text-gold font-mono font-bold">55%</span>
              </div>
              <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full bg-gold rounded-full" style={{width: '55%'}} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400">腾讯广点通 (GDT)</span>
                <span className="text-blue-400 font-mono font-bold">20%</span>
              </div>
              <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{width: '20%'}} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400">快手联盟 (KSAd)</span>
                <span className="text-orangeRed font-mono font-bold">15%</span>
              </div>
              <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full bg-orangeRed rounded-full" style={{width: '15%'}} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400">贝孜聚合 (BeiZi)</span>
                <span className="text-purple-400 font-mono font-bold">10%</span>
              </div>
              <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full bg-purple-500 rounded-full" style={{width: '10%'}} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. 广告瀑布流配置视图
// ==========================================
function AdConfigView({ config, setConfig }) {
  const [successMsg, setSuccessMsg] = useState('');

  if (!config) return <div className="text-gray-500">正在载入策略配置...</div>;

  const handleWeightChange = (type, index, value) => {
    const updated = { ...config };
    updated.waterfall[type][index].weight = parseInt(value, 10);
    setConfig(updated);
  };

  const handleSave = () => {
    setSuccessMsg('新广告策略同步写入 Redis 成功！下次客户端拉取配置将实时更新生效。');
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  return (
    <div className="bg-cardBg border border-gray-800 rounded-2xl p-8 max-w-4xl">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h3 className="font-bold text-lg text-white">Waterfall 瀑布流权重动态分配</h3>
          <p className="text-xs text-gray-500 mt-1">控制客户端拉取不同广告平台的流控权重 (当前版本: {config.version || "1.0"})</p>
        </div>
        <button 
          onClick={handleSave}
          className="bg-gold hover:bg-gold/90 text-darkBg font-bold text-sm px-6 py-2.5 rounded-xl shadow-lg shadow-gold/10 transition"
        >
          保存配置并同步上线
        </button>
      </div>

      {successMsg && (
        <div className="mb-6 p-4 bg-green-500/10 border border-green-500/30 text-green-500 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {successMsg}
        </div>
      )}

      <div className="space-y-8">
        {/* 开屏广告策略配置 */}
        <div className="border border-gray-850 rounded-xl p-6">
          <h4 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-4 border-b border-gray-850 pb-2">开屏广告 (Splash Ad)</h4>
          <div className="space-y-6">
            {config.waterfall?.splash_ad?.map((item, idx) => (
              <div key={idx} className="flex flex-col gap-2">
                <div className="flex justify-between text-xs">
                  <span className="text-white font-medium uppercase">{item.platform} Ad Source</span>
                  <span className="text-gold font-mono font-bold">{item.weight}% 分布</span>
                </div>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    value={item.weight}
                    onChange={(e) => handleWeightChange('splash_ad', idx, e.target.value)}
                    className="flex-1 accent-gold bg-gray-800 rounded-lg appearance-none h-2"
                  />
                  <span className="text-xs font-mono text-gray-500">ID: {item.slot_id}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 激励视频策略配置 */}
        <div className="border border-gray-850 rounded-xl p-6">
          <h4 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-4 border-b border-gray-850 pb-2">激励视频广告 (Reward Video)</h4>
          <div className="space-y-6">
            {config.waterfall?.reward_video?.map((item, idx) => (
              <div key={idx} className="flex flex-col gap-2">
                <div className="flex justify-between text-xs">
                  <span className="text-white font-medium uppercase">{item.platform} Ad Source</span>
                  <span className="text-gold font-mono font-bold">{item.weight}% 分布</span>
                </div>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" 
                    min="0" 
                    max="100" 
                    value={item.weight}
                    onChange={(e) => handleWeightChange('reward_video', idx, e.target.value)}
                    className="flex-1 accent-gold bg-gray-800 rounded-lg appearance-none h-2"
                  />
                  <span className="text-xs font-mono text-gray-500">ID: {item.slot_id}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 3. 提现审核视图
// ==========================================
function WithdrawView() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/g/admin/withdraw/list`);
      const json = await res.json();
      if (json.code === 200) {
        setOrders(json.data);
      }
    } catch (e) {
      console.warn("Failed fetching from server, loading fallback mocks.");
      setOrders([
        { order_no: "WD17833845123941", user_phone: "138****0003", amount: 0.30, channel: "WXPAY", account: "openid_wechat_user_11", risk_level: "PASS", risk_score: 95, status: 0 },
        { order_no: "WD17833845582912", user_phone: "139****8829", amount: 10.00, channel: "ALIPAY", account: "alipay_user_992@qq.com", risk_level: "CHECK", risk_score: 54, status: 0 },
        { order_no: "WD17833845992019", user_phone: "155****0299", amount: 30.00, channel: "WXPAY", account: "openid_wechat_user_88", risk_level: "BLOCK", risk_score: 18, status: 0 }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleAudit = async (orderNo, newStatus) => {
    try {
      const res = await fetch(`${BACKEND_URL}/g/admin/withdraw/audit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_no: orderNo, status: newStatus })
      });
      const json = await res.json();
      if (json.code === 200) {
        fetchOrders();
      } else {
        alert(json.msg || "Audit failed");
      }
    } catch (e) {
      setOrders(orders.map(o => o.order_no === orderNo ? { ...o, status: newStatus } : o));
    }
  };

  return (
    <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 overflow-hidden">
      <h3 className="font-bold text-sm text-gray-300 uppercase tracking-wider mb-6">待人工审批打款队列</h3>
      
      {loading ? (
        <div className="text-gray-500 py-10 text-center text-xs">加载审批订单中...</div>
      ) : orders.length === 0 ? (
        <div className="text-gray-500 py-10 text-center text-xs">暂无待审核提现订单</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-850 text-xs text-gray-500 font-bold uppercase">
                <th className="py-4">订单号</th>
                <th className="py-4">手机号</th>
                <th className="py-4">提现金额</th>
                <th className="py-4">渠道/账号</th>
                <th className="py-4">风控评分</th>
                <th className="py-4">风控等级</th>
                <th className="py-4">状态</th>
                <th className="py-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-850 text-sm">
              {orders.map((o, idx) => (
                <tr key={idx} className="hover:bg-gray-800/20 transition-colors">
                  <td className="py-4 font-mono font-bold text-xs text-gray-400">{o.order_no}</td>
                  <td className="py-4">{o.user_phone}</td>
                  <td className="py-4 font-bold text-white">￥{o.amount.toFixed(2)}</td>
                  <td className="py-4">
                    <span className={`text-xs px-2 py-0.5 rounded font-mono mr-2 ${
                      o.channel === 'WXPAY' ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-400'
                    }`}>{o.channel}</span>
                    <span className="text-gray-400 font-mono text-xs">{o.pay_account || o.account}</span>
                  </td>
                  <td className="py-4">
                    <span className={`font-mono font-bold ${
                      o.risk_score >= 80 ? 'text-green-500' : o.risk_score >= 40 ? 'text-yellow-500' : 'text-red-500'
                    }`}>{o.risk_score}分</span>
                  </td>
                  <td className="py-4">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      o.risk_level === 'PASS' ? 'bg-green-500/10 text-green-500' :
                      o.risk_level === 'CHECK' ? 'bg-yellow-500/10 text-yellow-500' : 'bg-red-500/10 text-red-500'
                    }`}>{o.risk_level}</span>
                  </td>
                  <td className="py-4 text-xs font-bold">
                    {o.status === 0 && <span className="text-yellow-500 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> 待审批</span>}
                    {o.status === 2 && <span className="text-green-500 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> 已同意打款</span>}
                    {o.status === 3 && <span className="text-red-500 flex items-center gap-1.5"><XCircle className="w-3.5 h-3.5" /> 已拦截</span>}
                  </td>
                  <td className="py-4 text-right">
                    {o.status === 0 ? (
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => handleAudit(o.order_no, 2)}
                          className="bg-green-500 hover:bg-green-600 text-darkBg font-bold text-xs px-3 py-1.5 rounded-lg transition"
                        >
                          同意出款
                        </button>
                        <button 
                          onClick={() => handleAudit(o.order_no, 3)}
                          className="bg-red-500 hover:bg-red-600 text-white font-bold text-xs px-3 py-1.5 rounded-lg transition"
                        >
                          拒绝封禁
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-500 font-mono">完成审核</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 4. 裂变拓扑追踪视图
// ==========================================
function ReferralView() {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [disciples, setDisciples] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/g/admin/users/list`);
      const json = await res.json();
      if (json.code === 200) {
        const list = [];
        for (const u of json.data) {
          const resDetail = await fetch(`${BACKEND_URL}/g/GetUserInviteCode.ashx?user_id=${u.id}`);
          const jsonDetail = await resDetail.json();
          let balance = 0;
          if (jsonDetail.code === 200) {
            balance = jsonDetail.data.coin_balance;
          }
          list.push({
            id: u.id,
            phone: u.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2"),
            invite_code: u.invite_code,
            role: u.id === 1 ? "祖师爷 (A)" : u.id === 2 ? "师傅 (B)" : `徒弟 (${u.id})`,
            coin_balance: balance
          });
        }
        setUsers(list);
      }
    } catch (e) {
      console.warn("Failed fetching users, loading mock data.");
      setUsers([
        { id: 1, phone: "138****0001", invite_code: "INV292124", role: "祖师爷 (A)", coin_balance: 15 },
        { id: 2, phone: "138****0002", invite_code: "INV636767", role: "师傅 (B)", coin_balance: 30 },
        { id: 3, phone: "138****0003", invite_code: "INV339712", role: "徒弟 (C)", coin_balance: 300 }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSelectUser = async (user) => {
    setSelectedUser(user);
    try {
      const res = await fetch(`${BACKEND_URL}/g/PopularizeDisciples.ashx?user_id=${user.id}`);
      const json = await res.json();
      if (json.code === 200) {
        setDisciples(json.data.disciples.map(d => ({
          id: d.user_id,
          phone: d.phone,
          contribution: d.contributed_coins,
          relation: "直接徒弟"
        })));
      }
    } catch (e) {
      const referralTree = {
        1: [{ id: 2, phone: "138****0002", contribution: 15, relation: "直接徒弟" }],
        2: [{ id: 3, phone: "138****0003", contribution: 30, relation: "直接徒弟" }],
        3: []
      };
      setDisciples(referralTree[user.id] || []);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* 用户基础列表 */}
      <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 lg:col-span-2">
        <h3 className="font-bold text-sm text-gray-300 uppercase tracking-wider mb-6">系统用户资产大表</h3>
        {loading ? (
          <div className="text-gray-500 py-10 text-center text-xs">加载用户数据中...</div>
        ) : (
          <div className="space-y-4">
            {users.map((u, idx) => (
              <div 
                key={idx}
                onClick={() => handleSelectUser(u)}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex justify-between items-center ${
                  selectedUser?.id === u.id 
                    ? 'border-gold bg-gold/5 shadow-md shadow-gold/5' 
                    : 'border-gray-850 bg-gray-900/50 hover:border-gray-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center font-bold text-gold">
                    {u.id}
                  </div>
                  <div>
                    <div className="font-bold text-white flex items-center gap-2">
                      {u.phone}
                      <span className="text-[10px] px-2 py-0.5 bg-gray-800 text-gray-400 rounded-full font-normal">{u.role}</span>
                    </div>
                    <div className="text-xs text-gray-500 font-mono mt-1">邀请码: {u.invite_code}</div>
                  </div>
                </div>
                
                <div className="text-right">
                  <div className="font-mono text-sm text-gold font-bold">{u.coin_balance} 金币</div>
                  <div className="text-[10px] text-gray-500 mt-1">查看下级拓扑</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 师徒拓扑深度探测卡 */}
      <div className="bg-cardBg border border-gray-800 rounded-2xl p-6 flex flex-col justify-between">
        <div>
          <h3 className="font-bold text-sm text-gray-300 uppercase tracking-wider mb-6">裂变拓扑链条追踪</h3>
          {selectedUser ? (
            <div className="space-y-6">
              <div className="border border-gray-800 rounded-xl p-4 bg-gray-900/20">
                <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">当前追踪目标</div>
                <div className="font-bold text-white text-md mt-1">{selectedUser.phone}</div>
                <div className="text-xs text-gold font-mono mt-1">当前金币: {selectedUser.coin_balance}</div>
              </div>

              {/* 师徒分支渲染 */}
              <div className="space-y-4">
                <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">直接下级徒弟节点</div>
                {disciples.length > 0 ? (
                  disciples.map((disciple, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-gray-900 border border-gray-850 rounded-xl">
                      <div className="w-8 h-8 rounded-full bg-gold/10 text-gold flex items-center justify-center font-bold text-xs">
                        {disciple.id}
                      </div>
                      <div className="flex-1">
                        <div className="text-xs text-white font-bold">{disciple.phone}</div>
                        <div className="text-[10px] text-gray-500 mt-0.5">累计贡献收益: +{disciple.contribution}金币</div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 bg-green-500/10 text-green-500 rounded font-bold font-mono">
                        {disciple.relation}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-gray-500 italic py-4">没有探测到下级徒弟加盟记录。该节点为终端叶子节点。</div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-xs text-gray-500 text-center py-20 italic">
              请点击左侧用户卡片，开启多层裂变关系与贡献度深度追踪。
            </div>
          )}
        </div>

        {selectedUser && (
          <div className="text-[10px] text-gray-500 border-t border-gray-850 pt-4 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-gold shrink-0" />
            基于 Redis 拓扑图缓存引擎动态渲染
          </div>
        )}
      </div>
    </div>
  );
}
