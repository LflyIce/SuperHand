'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  DatePicker,
  Descriptions,
  Image,
  Input,
  Modal,
  Select,
  Table,
  Tag,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { CarOutlined, CreditCardOutlined, OrderedListOutlined, RadarChartOutlined, SearchOutlined } from '@ant-design/icons';

interface OrderAmount {
  amount?: string | null;
  currencyCode?: string | null;
}

interface OrderItem {
  orderSn?: string;
  goodsName?: string;
  skuName?: string;
  quantity?: number;
  thumbUrl?: string;
  orderStatus?: number;
  orderCreateTime?: number;
  orderAmount?: OrderAmount | null;
  spec?: string;
  skuId?: string | number;
  goodsId?: string | number;
  [key: string]: unknown;
}

interface ParentOrderMap {
  parentOrderSn?: string;
  parentOrderStatus?: number;
  parentOrderTime?: number;
  parentShippingTime?: number;
  latestDeliveryTime?: number;
  shippingMethod?: number;
  orderPaymentType?: string | number;
  regionId?: number | string;
  siteId?: number | string;
  [key: string]: unknown;
}

interface Order {
  parentOrderMap?: ParentOrderMap;
  orderList?: OrderItem[];
  [key: string]: unknown;
}

const STATUS_MAP: Record<number, { text: string; color: string }> = {
  1: { text: '待发货', color: 'orange' },
  2: { text: '已发货', color: 'blue' },
  3: { text: '已完成', color: 'green' },
  4: { text: '已取消', color: 'red' },
  5: { text: '已签收', color: 'green' },
  6: { text: '已退款', color: 'red' },
};

const SHIPPING_MAP: Record<number, string> = {
  1: '海运',
  2: '空运',
  3: '陆运',
  4: '快递',
};

const PAYMENT_MAP: Record<string, string> = {
  1: '在线支付',
  2: '货到付款',
  3: '钱包余额',
};

const formatTimestamp = (input?: number | string | null) => {
  if (input === null || input === undefined || input === '') return '-';
  const numeric = Number(input);
  if (!Number.isFinite(numeric) || numeric <= 0) return String(input);
  const millis = numeric > 1e12 ? numeric : numeric * 1000;
  return dayjs(millis).format('YYYY-MM-DD HH:mm:ss');
};

const formatPayment = (value?: string | number) => {
  if (value === null || value === undefined || value === '') return '-';
  const text = PAYMENT_MAP[String(value)];
  return text || String(value);
};

const getStatusTag = (status?: number) => {
  if (!status) return <Tag>-</Tag>;
  const mapped = STATUS_MAP[status] || { text: `状态 ${status}`, color: 'default' };
  return <Tag color={mapped.color}>{mapped.text}</Tag>;
};

const sumOrderAmount = (orderList: OrderItem[] = []) => {
  const total = orderList.reduce((sum, item) => sum + Number(item.orderAmount?.amount || 0), 0);
  const currency = orderList.find((item) => item.orderAmount?.currencyCode)?.orderAmount?.currencyCode || '';
  return { total, currency };
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [orderKeyword, setOrderKeyword] = useState('');
  const [orderInput, setOrderInput] = useState('');
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [detail, setDetail] = useState<Order | null>(null);
  const pageSize = 20;

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page_no: String(page),
        page_size: String(pageSize),
      });
      if (statusFilter) params.set('parent_order_status', statusFilter);
      if (orderKeyword) params.set('search_text', orderKeyword);
      if (dateRange?.[0]) params.set('create_after', dateRange[0].startOf('day').format('YYYY-MM-DD'));
      if (dateRange?.[1]) params.set('create_before', dateRange[1].endOf('day').format('YYYY-MM-DD'));

      const resp = await fetch(`/api/temu/orders/?${params.toString()}`);
      const json = await resp.json();
      if (json.code === 0) {
        setOrders(json.data?.result?.pageItems || []);
        setTotal(json.data?.result?.totalItemNum || 0);
      } else {
        message.error(json.message || '获取订单失败');
      }
    } catch {
      message.error('获取订单失败');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, orderKeyword, dateRange]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const stats = useMemo(() => {
    const orderCount = orders.length;
    const subOrderCount = orders.reduce((sum, order) => sum + (order.orderList?.length || 0), 0);
    const totalAmount = orders.reduce((sum, order) => sum + sumOrderAmount(order.orderList).total, 0);
    const shippingCount = orders.filter((order) => !!order.parentOrderMap?.shippingMethod).length;
    return [
      { label: '订单总数', value: total, icon: <OrderedListOutlined />, tone: 'blue' },
      { label: '当前页子单', value: subOrderCount, icon: <RadarChartOutlined />, tone: 'violet' },
      { label: '当前页金额', value: totalAmount.toFixed(2), icon: <CreditCardOutlined />, tone: 'green' },
      { label: '已配置物流', value: shippingCount || orderCount, icon: <CarOutlined />, tone: 'orange' },
    ];
  }, [orders, total]);

  const columns: ColumnsType<Order> = [
    {
      title: '订单号',
      key: 'parentOrderSn',
      width: 180,
      render: (_value, record) => <code className="sh-code">{record.parentOrderMap?.parentOrderSn || '-'}</code>,
    },
    {
      title: '商品',
      key: 'goods',
      width: 340,
      render: (_value, record) => {
        const first = record.orderList?.[0];
        if (!first) return <span className="sh-muted">-</span>;
        return (
          <div className="sh-entity" onClick={(e) => e.stopPropagation()}>
            <Image src={first.thumbUrl} width={52} height={52} preview={false} className="sh-thumb" />
            <div className="sh-entity-content">
              <div className="sh-entity-title">{first.goodsName || '-'}</div>
              <div className="sh-entity-subline">
                <span>{first.spec || first.skuName || '-'}</span>
                <span>数量 {record.orderList?.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}</span>
                {(record.orderList?.length || 0) > 1 ? <span>另含 {record.orderList!.length - 1} 件</span> : null}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: '子单数',
      key: 'subCount',
      width: 90,
      render: (_value, record) => <span className="sh-numeric">{record.orderList?.length || 0}</span>,
    },
    {
      title: '金额',
      key: 'amount',
      width: 140,
      render: (_value, record) => {
        const { total: totalAmount, currency } = sumOrderAmount(record.orderList);
        return <span className="sh-numeric sh-price-primary">{currency} {totalAmount.toFixed(2)}</span>;
      },
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_value, record) => getStatusTag(record.parentOrderMap?.parentOrderStatus),
    },
    {
      title: '地区',
      key: 'region',
      width: 110,
      render: (_value, record) => record.parentOrderMap?.regionId ?? <span className="sh-muted">-</span>,
    },
    {
      title: '发货方式',
      key: 'shippingMethod',
      width: 120,
      render: (_value, record) => {
        const value = record.parentOrderMap?.shippingMethod;
        return value ? SHIPPING_MAP[value] || `方式 ${value}` : <span className="sh-muted">-</span>;
      },
    },
    {
      title: '支付方式',
      key: 'orderPaymentType',
      width: 120,
      render: (_value, record) => formatPayment(record.parentOrderMap?.orderPaymentType),
    },
    {
      title: '下单时间',
      key: 'parentOrderTime',
      width: 170,
      render: (_value, record) => <span className="sh-date">{formatTimestamp(record.parentOrderMap?.parentOrderTime)}</span>,
    },
    {
      title: '最迟发货',
      key: 'latestDeliveryTime',
      width: 170,
      render: (_value, record) => <span className="sh-date">{formatTimestamp(record.parentOrderMap?.latestDeliveryTime)}</span>,
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      fixed: 'right',
      render: (_value, record) => (
        <Button type="link" size="small" onClick={() => setDetail(record)}>详情</Button>
      ),
    },
  ];

  const statusOptions = [
    { value: '', label: '全部状态' },
    ...Object.entries(STATUS_MAP).map(([value, meta]) => ({ value, label: meta.text })),
  ];

  return (
    <div className="sh-page-stack sh-page-enter">
      <div className="sh-page-title">订单管理</div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        {stats.map((item) => (
          <div
            key={item.label}
            style={{
              flex: 1,
              background: 'var(--sh-bg)',
              border: '1px solid var(--sh-border)',
              borderRadius: 'var(--sh-r-md)',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <span
              style={{
                fontSize: 24,
                fontWeight: 600,
                color:
                  item.tone === 'green'
                    ? '#00c753'
                    : item.tone === 'orange'
                    ? '#faad14'
                    : item.tone === 'violet'
                    ? '#722ed1'
                    : '#080808',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {item.value}
            </span>
            <span style={{ fontSize: 13, color: 'var(--sh-gray-300)' }}>{item.label}</span>
          </div>
        ))}
      </div>

      <div className="sh-filter-wrap">
        <div className="sh-filter-row">
          <Input
            placeholder="搜索订单号 / 商品"
            prefix={<SearchOutlined />}
            allowClear
            value={orderInput}
            onChange={(e) => setOrderInput(e.target.value)}
            style={{ width: 240 }}
          />
          <Select
            value={statusFilter || undefined}
            onChange={(value) => {
              setStatusFilter(value || '');
              setPage(1);
            }}
            options={statusOptions}
            allowClear
            placeholder="筛选订单状态"
            style={{ width: 140 }}
          />
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(value) => {
              setDateRange(value);
              setPage(1);
            }}
            allowEmpty={[true, true]}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => {
            setOrderKeyword(orderInput.trim());
            setPage(1);
          }}>查询</Button>
        </div>
      </div>

      <div className="sh-content-card">
        <div className="sh-table">
          <Table<Order>
            columns={columns}
            dataSource={orders}
            rowKey={(record) => record.parentOrderMap?.parentOrderSn || JSON.stringify(record)}
            loading={loading}
            scroll={{ x: 1500 }}
            pagination={{
              current: page,
              pageSize,
              total,
              showTotal: (value) => `共 ${value} 笔订单`,
              onChange: (nextPage) => setPage(nextPage),
              size: 'small',
            }}
          />
        </div>
      </div>

      <Modal
        title="订单详情"
        open={!!detail}
        onCancel={() => setDetail(null)}
        footer={null}
        width={1040}
      >
        {detail && (
          <div className="sh-detail-stack">
            <Descriptions column={3} bordered size="small">
              <Descriptions.Item label="订单号">{detail.parentOrderMap?.parentOrderSn || '-'}</Descriptions.Item>
              <Descriptions.Item label="订单状态">{getStatusTag(detail.parentOrderMap?.parentOrderStatus)}</Descriptions.Item>
              <Descriptions.Item label="子单数">{detail.orderList?.length || 0}</Descriptions.Item>
              <Descriptions.Item label="订单金额">
                {(() => {
                  const { total: totalAmount, currency } = sumOrderAmount(detail.orderList);
                  return `${currency} ${totalAmount.toFixed(2)}`;
                })()}
              </Descriptions.Item>
              <Descriptions.Item label="地区">{detail.parentOrderMap?.regionId ?? '-'}</Descriptions.Item>
              <Descriptions.Item label="支付方式">{formatPayment(detail.parentOrderMap?.orderPaymentType)}</Descriptions.Item>
              <Descriptions.Item label="发货方式">
                {detail.parentOrderMap?.shippingMethod ? SHIPPING_MAP[detail.parentOrderMap.shippingMethod] || detail.parentOrderMap.shippingMethod : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="下单时间">{formatTimestamp(detail.parentOrderMap?.parentOrderTime)}</Descriptions.Item>
              <Descriptions.Item label="最迟发货">{formatTimestamp(detail.parentOrderMap?.latestDeliveryTime)}</Descriptions.Item>
            </Descriptions>

            <div className="sh-detail-section-title">子订单明细</div>
            <div className="sh-suborder-list">
              {(detail.orderList || []).map((item, index) => (
                <div key={`${item.orderSn || 'order'}-${index}`} className="sh-suborder-card">
                  <div className="sh-suborder-top">
                    <div className="sh-entity" onClick={(e) => e.stopPropagation()}>
                      <Image src={item.thumbUrl} width={56} height={56} preview={false} className="sh-thumb" />
                      <div className="sh-entity-content">
                        <div className="sh-entity-title">{item.goodsName || '-'}</div>
                        <div className="sh-entity-subline">
                          <span>{item.spec || item.skuName || '-'}</span>
                          <span>数量 {item.quantity || 0}</span>
                          <span>子单号 {item.orderSn || '-'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="sh-suborder-price">
                      {item.orderAmount?.currencyCode || ''} {Number(item.orderAmount?.amount || 0).toFixed(2)}
                    </div>
                  </div>
                  <Descriptions column={3} size="small" className="sh-flat-descriptions">
                    <Descriptions.Item label="子单状态">{item.orderStatus ?? '-'}</Descriptions.Item>
                    <Descriptions.Item label="创建时间">{formatTimestamp(item.orderCreateTime)}</Descriptions.Item>
                    <Descriptions.Item label="商品ID">{item.goodsId ?? '-'}</Descriptions.Item>
                    <Descriptions.Item label="SKU ID">{item.skuId ?? '-'}</Descriptions.Item>
                    <Descriptions.Item label="skuName">{item.skuName || '-'}</Descriptions.Item>
                    <Descriptions.Item label="spec">{item.spec || '-'}</Descriptions.Item>
                  </Descriptions>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
