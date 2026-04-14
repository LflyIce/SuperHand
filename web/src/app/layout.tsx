import type { Metadata } from 'next';
import './globals.css';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';

export const metadata: Metadata = {
  title: 'SuperHand — TEMU 半托管管理工具',
  description: '1688 采集 → TEMU 一键上架',
};

const theme = {
  token: {
    colorPrimary: '#5e6ad2',
    borderRadius: 6,
    fontFamily: "'Inter', 'Noto Sans SC', -apple-system, sans-serif",
    colorBgContainer: '#ffffff',
    controlHeight: 36,
    fontSize: 13,
  },
  components: {
    Button: { borderRadius: 6, fontWeight: 500, fontSize: 13 },
    Card: { borderRadiusLG: 10 },
    Input: { borderRadius: 6, fontSize: 13 },
    Select: { borderRadius: 6, fontSize: 13 },
    Table: { borderRadius: 10, fontSize: 13 },
    Modal: { borderRadiusLG: 10 },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <ConfigProvider locale={zhCN} theme={theme}>
          {children}
        </ConfigProvider>
      </body>
    </html>
  );
}
