'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Descriptions,
  Image,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
  Dropdown,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import {
  DeleteOutlined,
  EditOutlined,
  SearchOutlined,
  ShoppingOutlined,
  DownOutlined,
} from '@ant-design/icons';

interface MoneyValue {
  amount?: string | number | null;
  currency?: string | null;
}

interface Product {
  goodsId: number;
  goodsName: string;
  thumbUrl: string;
  price?: number;
  currency?: string;
  status4VO: number;
  quantity: number;
  subStatus4VO?: number | null;
  catId?: number | null;
  specName?: string | null;
  skuIdList?: number[];
  retailPrice?: MoneyValue | null;
  listPrice?: MoneyValue | null;
  crtTime?: number | string | null;
  goodsStatusChangeTime?: number | string | null;
  lowTrafficTag?: number | null;
  costTemplateId?: string | null;
  marketPrice?: number | string | null;
  outGoodsSn?: string | null;
  goodsShowSubStatus?: number | null;
  restrictedTrafficTag?: number | null;
  shipmentLimitSecond?: number | null;
  trademarkId?: number | null;
  brandId?: number | null;
  outSkuSnList?: string[];
  skuInfoList?: unknown[];
  createMicroTime?: number | null;
  goodsSn?: string | null;
  [key: string]: unknown;
}

interface CategoryNode {
  id: number;
  name: string;
  parentId: number | null;
}

interface SkuRow {
  key: string;
  skuId: string | number;
  thumbUrl?: string | null;
  specName?: string | null;
  quantity?: number | null;
  price?: string | number | null;
  currency?: string | null;
  retailPrice?: MoneyValue | null;
}

interface StatusCount {
  label: string;
  searchType: string;
  color: string;
}

const STATUS_MAP: Record<number, { text: string; color: string }> = {
  2: { text: '在售', color: 'green' },
  3: { text: '下架', color: 'orange' },
  4: { text: '未发布', color: 'blue' },
  5: { text: '草稿', color: 'default' },
  6: { text: '已删除', color: 'red' },
};

const STATUS_TABS = [
  { value: '1', label: '全部' },
  { value: '2', label: '在售' },
  { value: '3', label: '下架' },
  { value: '4', label: '未发布' },
  { value: '5', label: '草稿' },
  { value: '6', label: '已删除' },
];

const formatTimestamp = (input?: string | number | null) => {
  if (input === null || input === undefined || input === '') return '-';
  const numeric = Number(input);
  if (!Number.isFinite(numeric) || numeric <= 0) return String(input);
  const millis = numeric > 1e12 ? numeric : numeric * 1000;
  return dayjs(millis).format('YYYY-MM-DD HH:mm:ss');
};

const getCurrencySymbol = (currency?: string | null) => {
  if (currency === 'JPY') return '¥';
  if (currency === 'USD') return '$';
  return currency || '';
};

const formatMoney = (amount?: string | number | null, currency?: string | null) => {
  if (amount === null || amount === undefined || amount === '') return '-';
  const value = Number(amount);
  if (Number.isFinite(value)) {
    return `${getCurrencySymbol(currency)}${value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${getCurrencySymbol(currency)}${amount}`;
};

const getProductStatusTag = (status: number) => {
  const mapped = STATUS_MAP[status] || { text: `状态${status}`, color: 'default' };
  return <Tag color={mapped.color}>{mapped.text}</Tag>;
};

const getInventoryClass = (quantity: number) => {
  if (quantity <= 0) return 'danger';
  if (quantity <= 10) return 'warning';
  return 'success';
};

const PROXY_IMAGE = (url: string) =>
  url ? `/api/temu/image-proxy/?url=${encodeURIComponent(url)}` : undefined;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const pickValue = (record: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
};

const toCategoryNodes = (input: unknown): CategoryNode[] => {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => {
      if (!isRecord(item)) return null;
      const id = Number(pickValue(item, ['cat_id', 'catId', 'category_id', 'categoryId', 'id']));
      if (!Number.isFinite(id) || id <= 0) return null;
      const name = String(
        pickValue(item, ['category_name', 'categoryName', 'cat_name', 'catName', 'name']) || ''
      ).trim();
      if (!name) return null;
      const parentRaw = pickValue(item, ['parent_cat_id', 'parentCatId', 'parent_id', 'parentId', 'pId']);
      const parentIdNumber =
        parentRaw === undefined || parentRaw === null || parentRaw === ''
          ? null
          : Number(parentRaw);
      return {
        id,
        name,
        parentId:
          parentIdNumber !== null && Number.isFinite(parentIdNumber) && parentIdNumber > 0
            ? parentIdNumber
            : null,
      };
    })
    .filter((item): item is CategoryNode => !!item);
};

const extractCategoryList = (payload: unknown): CategoryNode[] => {
  if (!isRecord(payload)) return [];
  const candidates = [
    payload.data,
    isRecord(payload.data) ? payload.data.result : undefined,
    isRecord(payload.data) ? payload.data.list : undefined,
    isRecord(payload.data) ? payload.data.category_list : undefined,
    isRecord(payload.data) ? payload.data.categoryList : undefined,
    isRecord(payload.data) && isRecord(payload.data.result)
      ? payload.data.result.category_list
      : undefined,
    isRecord(payload.data) && isRecord(payload.data.result)
      ? payload.data.result.categoryList
      : undefined,
    isRecord(payload.data) && isRecord(payload.data.result)
      ? payload.data.result.list
      : undefined,
  ];
  for (const candidate of candidates) {
    const nodes = toCategoryNodes(candidate);
    if (nodes.length) return nodes;
  }
  return [];
};

const toMoneyValue = (value: unknown): MoneyValue | null => {
  if (!isRecord(value)) return null;
  const amount = pickValue(value, ['amount', 'value', 'price']);
  const currency = pickValue(value, ['currency', 'currencyCode']);
  if (amount === undefined && currency === undefined) return null;
  return {
    amount: amount as string | number | null | undefined,
    currency: currency as string | null | undefined,
  };
};

const normalizeSkuRows = (product: Product): SkuRow[] => {
  if (Array.isArray(product.skuInfoList) && product.skuInfoList.length) {
    return product.skuInfoList.map((item, index) => {
      const record = isRecord(item) ? item : {};
      const skuId =
        (pickValue(record, ['skuId', 'sku_id', 'id', 'goodsId', 'goods_id']) as string | number) ??
        product.skuIdList?.[index] ??
        `sku-${index}`;
      return {
        key: String(skuId),
        skuId,
        thumbUrl:
          (pickValue(record, ['thumbUrl', 'skuThumbUrl', 'picUrl', 'imageUrl', 'mainPic']) as string | null) ??
          product.thumbUrl,
        specName:
          (pickValue(record, ['specName', 'skuName', 'skuSpecName', 'specification', 'spec']) as string | null) ??
          null,
        quantity: Number(
          pickValue(record, ['quantity', 'stock', 'inventory', 'stockQuantity']) ?? product.quantity
        ),
        price: pickValue(record, ['price', 'retail_price', 'salePrice']) as string | number | null,
        currency:
          (pickValue(record, ['currency', 'currencyCode']) as string | null) ?? product.currency,
        retailPrice: toMoneyValue(pickValue(record, ['retailPrice', 'retail_price'])) ?? null,
      };
    });
  }

  return (product.skuIdList || []).map((skuId, index) => ({
    key: String(skuId ?? `sku-${index}`),
    skuId: skuId ?? `sku-${index}`,
    thumbUrl: product.thumbUrl,
    specName: product.specName || (index === 0 ? '默认规格' : `SKU ${index + 1}`),
    quantity: product.quantity,
    price: product.retailPrice?.amount ?? product.price,
    currency: product.retailPrice?.currency ?? product.currency,
    retailPrice: product.retailPrice ?? null,
  }));
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusType, setStatusType] = useState('1');
  const [searchInput, setSearchInput] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [detail, setDetail] = useState<Product | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [categoryPaths, setCategoryPaths] = useState<Record<number, string>>({});
  const categoryNodeCacheRef = useRef<Map<number, CategoryNode>>(new Map());
  const categoryPathCacheRef = useRef<Map<number, string>>(new Map());
  const categoryChildrenCacheRef = useRef<Map<string, Promise<CategoryNode[]>>>(new Map());
  const categoryFailedRef = useRef<Set<number>>(new Set());
  const pageSize = 20;

  // Status counts for stat cards
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({
    '1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
  });

  const fetchStatusCount = useCallback(async (searchType: string): Promise<number> => {
    try {
      const params = new URLSearchParams({
        page_no: '1',
        page_size: '1',
        goods_search_type: searchType,
      });
      const resp = await fetch(`/api/temu/products/?${params.toString()}`);
      const json = await resp.json();
      if (json.code === 0) {
        return json.data?.result?.total || 0;
      }
      return 0;
    } catch {
      return 0;
    }
  }, []);

  const loadStatusCounts = useCallback(async () => {
    const types = ['2', '3', '4', '5'];
    const results = await Promise.all(types.map((t) => fetchStatusCount(t)));
    const counts: Record<string, number> = {};
    let totalAll = 0;
    types.forEach((t, i) => {
      counts[t] = results[i];
      totalAll += results[i];
    });
    counts['1'] = totalAll;
    setStatusCounts(counts);
  }, [fetchStatusCount]);

  useEffect(() => {
    loadStatusCounts();
  }, [loadStatusCounts]);

  const buildCategoryPath = useCallback((catId: number) => {
    const cached = categoryPathCacheRef.current.get(catId);
    if (cached) return cached;
    const visited = new Set<number>();
    const names: string[] = [];
    let currentId: number | null = catId;
    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const node = categoryNodeCacheRef.current.get(currentId);
      if (!node?.name) break;
      names.unshift(node.name);
      currentId = node.parentId;
    }
    if (!names.length) return null;
    const path = names.join(' > ');
    categoryPathCacheRef.current.set(catId, path);
    return path;
  }, []);

  const fetchCategoryChildren = useCallback(
    async (parentCatId?: number | null, signal?: AbortSignal) => {
      const cacheKey = parentCatId ? String(parentCatId) : 'root';
      const cachedPromise = categoryChildrenCacheRef.current.get(cacheKey);
      if (cachedPromise) return cachedPromise;
      const request = (async () => {
        const params = new URLSearchParams();
        if (parentCatId) params.set('parent_cat_id', String(parentCatId));
        const url = params.toString()
          ? `/api/temu/categories/?${params.toString()}`
          : '/api/temu/categories/';
        const resp = await fetch(url, { signal });
        const json = await resp.json();
        if (json.code !== 0) throw new Error(json.message || '获取类目失败');
        const nodes = extractCategoryList(json);
        nodes.forEach((node) => categoryNodeCacheRef.current.set(node.id, node));
        return nodes;
      })().catch((error) => {
        categoryChildrenCacheRef.current.delete(cacheKey);
        throw error;
      });
      categoryChildrenCacheRef.current.set(cacheKey, request);
      return request;
    },
    []
  );

  const ensureCategoryPaths = useCallback(
    async (catIds: Array<number | null | undefined>) => {
      const ids = Array.from(
        new Set(catIds.filter((item): item is number => Number.isFinite(item) && Number(item) > 0))
      );
      const pendingIds = ids.filter(
        (id) => !categoryPathCacheRef.current.has(id) && !categoryFailedRef.current.has(id)
      );
      if (!pendingIds.length) {
        if (ids.length) {
          setCategoryPaths((prev) => {
            const next = { ...prev };
            let changed = false;
            ids.forEach((id) => {
              const path = categoryPathCacheRef.current.get(id);
              if (path && next[id] !== path) {
                next[id] = path;
                changed = true;
              }
            });
            return changed ? next : prev;
          });
        }
        return;
      }
      const targetIds = new Set(pendingIds);
      const queue: Array<number | null> = [null];
      const visitedParents = new Set<string>(['root']);
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);
      try {
        while (queue.length && targetIds.size) {
          const parentId = queue.shift() ?? null;
          const children = await fetchCategoryChildren(parentId, controller.signal);
          children.forEach((node) => {
            if (!visitedParents.has(String(node.id))) {
              visitedParents.add(String(node.id));
              queue.push(node.id);
            }
            if (targetIds.has(node.id)) targetIds.delete(node.id);
          });
        }
        const resolvedEntries: Record<number, string> = {};
        ids.forEach((id) => {
          const path = buildCategoryPath(id);
          if (path) resolvedEntries[id] = path;
          else if (!categoryPathCacheRef.current.has(id)) categoryFailedRef.current.add(id);
        });
        if (Object.keys(resolvedEntries).length) {
          setCategoryPaths((prev) => ({ ...prev, ...resolvedEntries }));
        }
      } catch {
        pendingIds.forEach((id) => categoryFailedRef.current.add(id));
      } finally {
        window.clearTimeout(timer);
      }
    },
    [buildCategoryPath, fetchCategoryChildren]
  );

  const getCategoryDisplay = useCallback(
    (catId?: number | null) => {
      if (!catId) return '-';
      return categoryPaths[catId] || categoryPathCacheRef.current.get(catId) || String(catId);
    },
    [categoryPaths]
  );

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page_no: String(page),
        page_size: String(pageSize),
        goods_search_type: statusType,
      });
      if (searchKeyword) params.set('search_text', searchKeyword.trim());
      if (dateRange?.[0])
        params.set('create_after', dateRange[0].startOf('day').valueOf().toString());
      if (dateRange?.[1])
        params.set('create_before', dateRange[1].endOf('day').valueOf().toString());
      const resp = await fetch(`/api/temu/products/?${params.toString()}`);
      const json = await resp.json();
      if (json.code === 0) {
        const goodsList = json.data?.result?.goodsList || [];
        setProducts(goodsList);
        setTotal(json.data?.result?.total || 0);
        void ensureCategoryPaths(goodsList.map((item: Product) => item.catId));
      } else {
        message.error(json.message || '获取商品列表失败');
      }
    } catch {
      message.error('获取商品列表失败');
    } finally {
      setLoading(false);
    }
  }, [page, statusType, searchKeyword, dateRange, ensureCategoryPaths]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleDelete = async (goodsId: number) => {
    try {
      const resp = await fetch('/api/temu/product/delete/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goods_id: goodsId }),
      });
      const json = await resp.json();
      if (json.code === 0) {
        message.success('删除成功');
        fetchProducts();
        loadStatusCounts();
      } else {
        message.error(json.message || '删除失败');
      }
    } catch {
      message.error('请求失败');
    }
  };

  const handleBatchDelete = async () => {
    if (!selectedRowKeys.length) return;
    try {
      const results = await Promise.all(
        selectedRowKeys.map((key) =>
          fetch('/api/temu/product/delete/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ goods_id: Number(key) }),
          }).then((r) => r.json())
        )
      );
      const failed = results.filter((r) => r.code !== 0);
      if (failed.length === 0) {
        message.success(`成功删除 ${selectedRowKeys.length} 个商品`);
      } else {
        message.warning(`${selectedRowKeys.length - failed.length} 个成功，${failed.length} 个失败`);
      }
      setSelectedRowKeys([]);
      fetchProducts();
      loadStatusCounts();
    } catch {
      message.error('批量删除失败');
    }
  };

  // Stat cards config
  const statCards: StatusCount[] = [
    { label: '商品总数', searchType: '1', color: '#080808' },
    { label: '在售', searchType: '2', color: '#00c753' },
    { label: '下架', searchType: '3', color: '#faad14' },
    { label: '未发布', searchType: '4', color: '#146ef5' },
    { label: '草稿', searchType: '5', color: '#ababab' },
  ];

  const skuColumns: ColumnsType<SkuRow> = [
    {
      title: 'SKU 商品',
      dataIndex: 'specName',
      key: 'sku',
      render: (_value, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Image
            src={PROXY_IMAGE(record.thumbUrl || '') || undefined}
            width={40}
            height={40}
            preview
            style={{ borderRadius: 4, objectFit: 'cover' }}
            fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwAJhAPk2iUKiAAAAABJRU5ErkJggg=="
          />
          <div>
            <div style={{ fontWeight: 500 }}>{record.specName || '默认规格'}</div>
            <div style={{ color: '#999', fontSize: 12 }}>ID: {record.skuId}</div>
          </div>
        </div>
      ),
    },
    {
      title: '售价',
      key: 'price',
      width: 120,
      render: (_value, record) => (
        <span style={{ fontWeight: 600, color: '#f50' }}>
          {formatMoney(record.retailPrice?.amount ?? record.price, record.retailPrice?.currency ?? record.currency)}
        </span>
      ),
    },
    {
      title: '库存',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 80,
      render: (value?: number | null) => {
        const qty = Number(value ?? 0);
        const color = qty <= 0 ? '#ff4d4f' : qty <= 10 ? '#faad14' : '#52c41a';
        return <span style={{ color, fontWeight: 600 }}>{value ?? '-'}</span>;
      },
    },
  ];

  const columns: ColumnsType<Product> = [
    {
      title: '商品信息',
      dataIndex: 'goodsName',
      key: 'goods',
      width: 300,
      render: (_value, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Image
            src={PROXY_IMAGE(record.thumbUrl)}
            width={56}
            height={56}
            preview
            style={{ borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
            fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwAJhAPk2iUKiAAAAABJRU5ErkJggg=="
            onClick={(e) => e.stopPropagation()}
          />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontWeight: 500,
                fontSize: 13,
                marginBottom: 4,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {record.goodsName || '-'}
            </div>
            <div style={{ color: '#999', fontSize: 12 }}>
              SKC: {record.goodsId} · SKU: {record.skuIdList?.length || 0}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '类目',
      dataIndex: 'catId',
      key: 'catId',
      width: 180,
      render: (value?: number | null) => {
        const path = value ? getCategoryDisplay(value) : null;
        return path && path !== String(value) ? (
          <span style={{ fontSize: 12, color: '#666' }}>{path}</span>
        ) : value ? (
          <span style={{ color: '#999' }}>{value}</span>
        ) : (
          <span style={{ color: '#ccc' }}>-</span>
        );
      },
    },
    {
      title: '供货价',
      key: 'retailPrice',
      width: 120,
      sorter: (a, b) => {
        const av = Number(a.retailPrice?.amount ?? a.price ?? 0);
        const bv = Number(b.retailPrice?.amount ?? b.price ?? 0);
        return av - bv;
      },
      render: (_value, record) => (
        <span style={{ fontWeight: 600, color: '#f50' }}>
          {formatMoney(record.retailPrice?.amount ?? record.price, record.retailPrice?.currency ?? record.currency)}
        </span>
      ),
    },
    {
      title: '库存',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 80,
      sorter: (a, b) => a.quantity - b.quantity,
      render: (value: number) => {
        const color = value <= 0 ? '#ff4d4f' : value <= 10 ? '#faad14' : '#52c41a';
        return <span style={{ color, fontWeight: 600 }}>{value}</span>;
      },
    },
    {
      title: '状态',
      dataIndex: 'status4VO',
      key: 'status4VO',
      width: 90,
      render: (value: number) => getProductStatusTag(value),
    },
    {
      title: '创建时间',
      dataIndex: 'crtTime',
      key: 'crtTime',
      width: 160,
      sorter: (a, b) => {
        const ta = Number(a.crtTime ?? a.createMicroTime ?? 0);
        const tb = Number(b.crtTime ?? b.createMicroTime ?? 0);
        return ta - tb;
      },
      render: (value: Product['crtTime'], record) => (
        <span style={{ fontSize: 12, color: '#666' }}>
          {formatTimestamp(value ?? record.createMicroTime)}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      fixed: 'right',
      render: (_value, record) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Space size={4}>
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => setDetail(record)}
            >
              详情
            </Button>
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'delete',
                    label: '删除商品',
                    icon: <DeleteOutlined />,
                    danger: true,
                    onClick: () => {
                      Modal.confirm({
                        title: '确认删除？',
                        content: `商品：${record.goodsName}（ID: ${record.goodsId}）`,
                        okText: '确认删除',
                        okType: 'danger',
                        cancelText: '取消',
                        onOk: () => handleDelete(record.goodsId),
                      });
                    },
                  },
                ],
              }}
            >
              <Button type="link" size="small">
                更多 <DownOutlined />
              </Button>
            </Dropdown>
          </Space>
        </div>
      ),
    },
  ];

  const hasSelected = selectedRowKeys.length > 0;

  return (
    <div className="sh-page-stack sh-page-enter">
      <div className="sh-page-title">商品管理</div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        {statCards.map((card) => (
          <div
            key={card.searchType}
            style={{
              flex: 1,
              background: 'var(--sh-bg)',
              border: '1px solid var(--sh-border)',
              borderRadius: 'var(--sh-r-md)',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
            }}
            onClick={() => {
              setStatusType(card.searchType);
              setPage(1);
            }}
          >
            <span
              style={{
                fontSize: 24,
                fontWeight: 600,
                color: card.color,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {statusCounts[card.searchType] ?? '-'}
            </span>
            <span style={{ fontSize: 13, color: 'var(--sh-gray-300)' }}>{card.label}</span>
          </div>
        ))}
      </div>

      <div className="sh-filter-wrap">
        <div className="sh-filter-row">
          <Input
            placeholder="搜索商品名称 / ID"
            prefix={<SearchOutlined />}
            allowClear
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ width: 240 }}
          />
          <Select
            placeholder="状态筛选"
            allowClear
            value={statusType}
            onChange={(value) => {
              setStatusType(value || '1');
              setPage(1);
            }}
            style={{ width: 120 }}
            options={STATUS_TABS.map((item) => ({ value: item.value, label: item.label }))}
          />
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(value) => {
              setDateRange(value);
              setPage(1);
            }}
            allowEmpty={[true, true]}
            placeholder={['开始日期', '结束日期']}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => {
            setPage(1);
            setSearchKeyword(searchInput.trim());
          }}>查询</Button>
          <Button onClick={() => {
            setSearchInput('');
            setSearchKeyword('');
            setDateRange(null);
            setPage(1);
          }}>重置</Button>
        </div>
      </div>

      {hasSelected && (
        <div
          style={{
            marginBottom: 12,
            padding: '8px 16px',
            background: '#e6f4ff',
            borderRadius: 6,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span style={{ color: '#1677ff', fontWeight: 500 }}>
            已选择 {selectedRowKeys.length} 个商品
          </span>
          <Popconfirm
            title={`确认删除 ${selectedRowKeys.length} 个商品？`}
            onConfirm={handleBatchDelete}
            okText="确认"
            cancelText="取消"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              批量删除
            </Button>
          </Popconfirm>
          <Button size="small" onClick={() => setSelectedRowKeys([])}>
            取消选择
          </Button>
        </div>
      )}

      <div className="sh-content-card">
        <Table<Product>
          columns={columns}
          dataSource={products}
          rowKey="goodsId"
          loading={loading}
          scroll={{ x: 1100 }}
          size="middle"
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
          }}
          expandable={
            (products.some((p) => (p.skuIdList?.length || 0) > 1)) ? {
              expandedRowRender: (record) => (
                <div style={{ padding: '8px 0' }} onClick={(e) => e.stopPropagation()}>
                  <div style={{ marginBottom: 8, fontWeight: 500, color: '#666' }}>
                    SKU 子规格（{record.skuIdList?.length || 0} 个）
                  </div>
                  <Table<SkuRow>
                    columns={skuColumns}
                    dataSource={normalizeSkuRows(record)}
                    rowKey="key"
                    pagination={false}
                    size="small"
                  />
                </div>
              ),
              rowExpandable: (record) => (record.skuIdList?.length || 0) > 1,
            } : undefined
          }
          pagination={{
            current: page,
            pageSize,
            total,
            showTotal: (value) => `共 ${value} 个商品`,
            showSizeChanger: false,
            onChange: (nextPage) => setPage(nextPage),
            size: 'small',
          }}
        />
      </div>

      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingOutlined style={{ color: '#1677ff' }} />
            <span>商品详情</span>
          </div>
        }
        open={!!detail}
        onCancel={() => setDetail(null)}
        footer={null}
        width={860}
      >
        {detail && (
          <div>
            <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
              <Image
                src={PROXY_IMAGE(detail.thumbUrl)}
                width={120}
                height={120}
                preview
                style={{ borderRadius: 8, objectFit: 'cover' }}
                fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwAJhAPk2iUKiAAAAABJRU5ErkJggg=="
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
                  {detail.goodsName}
                </div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  {getProductStatusTag(detail.status4VO)}
                  {detail.subStatus4VO != null && <Tag>子状态 {detail.subStatus4VO}</Tag>}
                </div>
                <div style={{ color: '#999', fontSize: 13 }}>
                  SKC: <code>{detail.goodsId}</code> · SKC编码: {detail.goodsSn || '-'}
                </div>
              </div>
            </div>

            {(detail.skuIdList?.length || 0) > 0 && (
              <Card
                size="small"
                title={`SKU 信息（${detail.skuIdList?.length || 0} 个）`}
                style={{ marginBottom: 16 }}
              >
                <Table<SkuRow>
                  columns={skuColumns}
                  dataSource={normalizeSkuRows(detail)}
                  rowKey="key"
                  pagination={false}
                  size="small"
                />
              </Card>
            )}

            <Card size="small" title="基本信息" style={{ marginBottom: 16 }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="类目">
                  {getCategoryDisplay(detail.catId)}
                </Descriptions.Item>
                <Descriptions.Item label="规格">
                  {detail.specName || '-'}
                </Descriptions.Item>
                <Descriptions.Item label="创建时间">
                  {formatTimestamp(detail.crtTime ?? detail.createMicroTime)}
                </Descriptions.Item>
                <Descriptions.Item label="状态变更">
                  {formatTimestamp(detail.goodsStatusChangeTime)}
                </Descriptions.Item>
              </Descriptions>
            </Card>

            <Card size="small" title="价格信息" style={{ marginBottom: 16 }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="零售价">
                  <span style={{ fontWeight: 600, color: '#f50' }}>
                    {formatMoney(detail.retailPrice?.amount, detail.retailPrice?.currency ?? detail.currency)}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="原价">
                  {formatMoney(detail.listPrice?.amount, detail.listPrice?.currency ?? detail.currency)}
                </Descriptions.Item>
                <Descriptions.Item label="市场价格">
                  {detail.marketPrice ?? '-'}
                </Descriptions.Item>
                <Descriptions.Item label="币种">
                  {detail.currency || '-'}
                </Descriptions.Item>
              </Descriptions>
            </Card>

            <Card size="small" title="其他信息">
              <Descriptions column={2} size="small">
                <Descriptions.Item label="库存">
                  <span
                    style={{
                      color:
                        detail.quantity <= 0
                          ? '#ff4d4f'
                          : detail.quantity <= 10
                          ? '#faad14'
                          : '#52c41a',
                      fontWeight: 600,
                    }}
                  >
                    {detail.quantity}
                  </span>
                </Descriptions.Item>
                <Descriptions.Item label="SKU数量">
                  {detail.skuIdList?.length || 0}
                </Descriptions.Item>
                <Descriptions.Item label="外部商品编号">
                  {detail.outGoodsSn || '-'}
                </Descriptions.Item>
                <Descriptions.Item label="外部SKU编号">
                  {detail.outSkuSnList?.length ? detail.outSkuSnList.join(', ') : '-'}
                </Descriptions.Item>
                <Descriptions.Item label="品牌ID">
                  {detail.brandId ?? '-'}
                </Descriptions.Item>
                <Descriptions.Item label="商标ID">
                  {detail.trademarkId ?? '-'}
                </Descriptions.Item>
              </Descriptions>
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
}
