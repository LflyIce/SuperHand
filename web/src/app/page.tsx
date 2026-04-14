'use client';

import { useState } from 'react';
import {
  RocketOutlined,
  ShoppingOutlined,
  OrderedListOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import PublishPage from '../components/PublishPage';
import ProductsPage from '../components/ProductsPage';
import OrdersPage from '../components/OrdersPage';
import StockPage from '../components/StockPage';

const menuItems = [
  { key: 'publish', icon: <RocketOutlined />, label: '一键上架' },
  { key: 'products', icon: <ShoppingOutlined />, label: '商品管理' },
  { key: 'orders', icon: <OrderedListOutlined />, label: '订单管理' },
  { key: 'stock', icon: <BarChartOutlined />, label: '库存管理' },
];

export default function HomePage() {
  const [page, setPage] = useState('publish');

  const renderPage = () => {
    switch (page) {
      case 'publish': return <PublishPage />;
      case 'products': return <ProductsPage />;
      case 'orders': return <OrdersPage />;
      case 'stock': return <StockPage />;
      default: return <PublishPage />;
    }
  };

  return (
    <>
      <nav className="sh-sidebar">
        <div className="sh-logo">
          <div className="sh-logo-icon">🖐</div>
          <div>
            <div className="sh-logo-text">SuperHand</div>
            <div className="sh-logo-sub">TEMU 半托管</div>
          </div>
        </div>
        <div className="sh-menu">
          {menuItems.map(item => (
            <button
              key={item.key}
              className={`sh-menu-item ${page === item.key ? 'active' : ''}`}
              onClick={() => setPage(item.key)}
            >
              <span className="sh-menu-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
        <div className="sh-sidebar-footer">v2.0</div>
      </nav>
      <main className="sh-main">
        <div className="sh-page-enter" key={page}>
          {renderPage()}
        </div>
      </main>
    </>
  );
}
