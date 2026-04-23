'use client';

import { Card, Descriptions, Image, Select, Space, Tag } from 'antd';
import { useState } from 'react';

/** Proxy external images through backend to avoid hotlink protection */
const proxyUrl = (url: string) => {
  if (!url) return url;
  if (url.startsWith('http') && (url.includes('alicdn.com') || url.includes('1688.com') || url.includes('temu.com') || url.includes('img-temu.com'))) {
    return `/api/temu/image-proxy/?url=${encodeURIComponent(url)}`;
  }
  return url;
};

type UnknownRecord = Record<string, unknown>;
type Nullable<T> = T | null;

export interface CategoryOption {
  id: string;
  label: string;
  path?: string;
}

export interface AlibabaAttributeItem {
  name: string;
  value: string;
}

export interface AlibabaSkuItem {
  key: string;
  name: string;
  price: string;
  image?: string;
  attributes: AlibabaAttributeItem[];
}

export interface AlibabaProduct {
  offerId: string;
  title: string;
  price: string;
  images: string[];
  detailImages: string[];
  attributes: AlibabaAttributeItem[];
  skus: AlibabaSkuItem[];
}

export interface PublishPreviewModel {
  alibaba: AlibabaProduct | null;
  categories: CategoryOption[];
  mappedTitle: string;
  mappedImages: string[];
  mappedSkuCount: number;
  mappedAttributes: AlibabaAttributeItem[];
}

const asRecord = (value: unknown): UnknownRecord | null => {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as UnknownRecord;
  return null;
};

const asString = (value: unknown) => {
  if (value === null || value === undefined) return '';
  return String(value);
};

const isDefined = <T,>(value: Nullable<T>): value is T => value !== null;

const collectString = (record: UnknownRecord | null, keys: string[]) => {
  if (!record) return '';
  for (const key of keys) {
    const value = record[key];
    if (value !== null && value !== undefined && value !== '') return String(value);
  }
  return '';
};

const collectNumberString = (record: UnknownRecord | null, keys: string[]) => {
  if (!record) return '';
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
};

const normalizeAttributeList = (input: unknown): AlibabaAttributeItem[] => {
  if (Array.isArray(input)) {
    return input
      .map((item) => {
        const record = asRecord(item);
        if (!record) return null;
        const name = collectString(record, ['name', 'attribute_name', 'prop', 'key']);
        const value = collectString(record, ['value', 'attribute_value', 'val']);
        if (!name && !value) return null;
        return { name: name || '属性', value: value || '-' };
      })
      .filter((item): item is AlibabaAttributeItem => item !== null);
  }

  const record = asRecord(input);
  if (!record) return [];
  return Object.entries(record)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([name, value]) => ({ name, value: asString(value) }));
};

const normalizeSkuList = (input: unknown): AlibabaSkuItem[] => {
  if (!Array.isArray(input)) return [];
  const items: Array<Nullable<AlibabaSkuItem>> = input
    .map((item, index) => {
      const record = asRecord(item);
      if (!record) return null;
      const attributes = normalizeAttributeList(record.attributes ?? record.specs ?? record.properties);
      const name =
        collectString(record, ['sku_name', 'name', 'spec', 'title']) ||
        attributes.map((attribute) => `${attribute.name}:${attribute.value}`).join(' / ') ||
        `SKU ${index + 1}`;
      const price = collectString(record, ['price', 'sku_price', 'sale_price']) || '-';
      const image = collectString(record, ['image', 'image_url', 'sku_image', 'img']);
      return {
        key: collectString(record, ['sku_id', 'id']) || `${index}`,
        name,
        price,
        image: image || undefined,
        attributes,
      };
    });
  return items.filter(isDefined);
};

const normalizeAlibaba = (input: unknown): AlibabaProduct | null => {
  const record = asRecord(input);
  if (!record) return null;

  const imageCandidates = [
    record.images,
    record.main_images,
    record.image_urls,
    record.imgs,
  ].find((value) => Array.isArray(value));
  const images = Array.isArray(imageCandidates)
    ? imageCandidates.map((item) => asString(item)).filter(Boolean)
    : [];

  return {
    offerId: collectNumberString(record, ['offer_id', 'item_id', 'id']),
    title: collectString(record, ['title', 'subject', 'name']) || '未命名商品',
    price: collectString(record, ['price', 'price_text', 'price_range']) || '-',
    images,
    detailImages: Array.isArray(record.detail_images)
      ? record.detail_images.map((item: unknown) => asString(item)).filter(Boolean)
      : [],
    attributes: normalizeAttributeList(record.attributes ?? record.props ?? record.property_list),
    skus: normalizeSkuList(record.sku_map ?? record.skus ?? record.sku_list ?? record.skuInfos),
  };
};

const normalizeCategories = (input: unknown): CategoryOption[] => {
  const list = Array.isArray(input)
    ? input
    : Array.isArray(asRecord(input)?.recommendations)
      ? (asRecord(input)?.recommendations as unknown[])
      : Array.isArray(asRecord(input)?.items)
        ? (asRecord(input)?.items as unknown[])
        : input
          ? [input]
          : [];

  const items: Array<Nullable<CategoryOption>> = list
    .map((item) => {
      const record = asRecord(item);
      if (!record) return null;
      const id = collectNumberString(record, ['category_id', 'id', 'leaf_category_id', 'target_category_id']);
      const label =
        collectString(record, ['category_name', 'name', 'label', 'title']) ||
        collectString(record, ['category_path', 'path']);
      const path = collectString(record, ['category_path', 'path', 'full_path']);
      if (!id && !label && !path) return null;
      return {
        id: id || label || path,
        label: label || path || `类目 ${id}`,
        path: path || undefined,
      };
    });
  return items.filter(isDefined);
};

export const normalizePreviewData = (input: unknown): PublishPreviewModel => {
  const record = asRecord(input);
  const alibaba = normalizeAlibaba(record?.alibaba);
  return {
    alibaba,
    categories: normalizeCategories(record?.temu_category),
    mappedTitle: collectString(record, ['mapped_title']) || alibaba?.title || '-',
    mappedImages: Array.isArray(record?.mapped_images)
      ? record!.mapped_images.map((item) => asString(item)).filter(Boolean)
      : [],
    mappedSkuCount: Number(record?.mapped_sku_count || alibaba?.skus.length || 0),
    mappedAttributes: normalizeAttributeList(record?.mapped_attributes),
  };
};

interface PublishPreviewPanelProps {
  preview: PublishPreviewModel;
  selectedCategoryId?: string;
  onCategoryChange?: (value: string) => void;
}

export function PublishPreviewPanel({
  preview,
  selectedCategoryId,
  onCategoryChange,
}: PublishPreviewPanelProps) {
  const { alibaba } = preview;
  const [previewImage, setPreviewImage] = useState(alibaba?.images?.[0] || alibaba?.detailImages?.[0] || '');

  return (
    <div className="sh-preview-grid">
      <Card title="1688 商品信息">
        {alibaba ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4, marginBottom: 10 }}>{alibaba.title}</div>
              <Space size={[6, 6]} wrap>
                <Tag color="blue">ID {alibaba.offerId || '-'}</Tag>
                <Tag color="gold">¥{alibaba.price}</Tag>
                <Tag>{alibaba.skus.length} SKU</Tag>
                <Tag>{alibaba.attributes.length} 属性</Tag>
              </Space>
            </div>

            {/* Image Preview */}
            {(alibaba.images.length > 0 || alibaba.detailImages.length > 0) ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Main preview area */}
                <div style={{
                  width: '100%',
                  height: 320,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#fafafa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid #f0f0f0',
                }}>
                  <Image
                    src={proxyUrl(previewImage)}
                    alt={alibaba.title}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    preview={{ mask: '🔍 放大查看' }}
                  />
                </div>

                {/* Main images thumbnails */}
                {alibaba.images.length > 0 ? (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#666', marginBottom: 6 }}>商品主图 ({alibaba.images.length})</div>
                    <div className="sh-thumb-grid">
                      {alibaba.images.map((image, index) => (
                        <div
                          key={`main-${index}`}
                          onClick={() => setPreviewImage(image)}
                          style={{
                            width: 72, height: 72, borderRadius: 6, overflow: 'hidden',
                            cursor: 'pointer', border: previewImage === image ? '2px solid #1677ff' : '2px solid transparent',
                            transition: 'border-color 0.2s',
                          }}
                        >
                          <img src={proxyUrl(image)} alt={`主图 ${index + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Detail images thumbnails */}
                {alibaba.detailImages.length > 0 ? (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#666', marginBottom: 6 }}>商品详情图 ({alibaba.detailImages.length})</div>
                    <div className="sh-thumb-grid">
                      {alibaba.detailImages.map((image, index) => (
                        <div
                          key={`detail-${index}`}
                          onClick={() => setPreviewImage(image)}
                          style={{
                            width: 72, height: 72, borderRadius: 6, overflow: 'hidden',
                            cursor: 'pointer', border: previewImage === image ? '2px solid #722ed1' : '2px solid transparent',
                            transition: 'border-color 0.2s',
                          }}
                        >
                          <img src={proxyUrl(image)} alt={`详情图 ${index + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* SKU List - scrollable */}
            <div>
              <div className="sh-detail-section-title">SKU 列表</div>
              <div className="sh-sku-scroll">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {alibaba.skus.length > 0 ? (
                    alibaba.skus.map((sku) => (
                      <div key={sku.key} className="sh-sku-item">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {sku.image ? (
                            <Image src={proxyUrl(sku.image)} alt={sku.name} width={40} height={40} style={{ borderRadius: 4, objectFit: 'cover' }} preview={false} />
                          ) : null}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 500, fontSize: 13, color: '#080808' }}>{sku.name}</div>
                            <div style={{ color: '#ababab', fontSize: 12 }}>¥{sku.price}</div>
                          </div>
                        </div>
                        {sku.attributes.length > 0 ? (
                          <Space size={[4, 4]} wrap>
                            {sku.attributes.map((attribute) => (
                              <span key={`${sku.key}-${attribute.name}-${attribute.value}`} className="sh-attr-pill">
                                {attribute.name}: {attribute.value}
                              </span>
                            ))}
                          </Space>
                        ) : null}
                      </div>
                    ))
                  ) : (
                    <span style={{ color: '#ababab', fontSize: 13 }}>暂无 SKU 数据</span>
                  )}
                </div>
              </div>
            </div>

            {/* Attributes */}
            <div>
              <div className="sh-detail-section-title">属性列表</div>
              {alibaba.attributes.length > 0 ? (
                <Space size={[6, 6]} wrap>
                  {alibaba.attributes.map((attribute) => (
                    <span key={`${attribute.name}-${attribute.value}`} className="sh-attr-pill">
                      {attribute.name}: {attribute.value}
                    </span>
                  ))}
                </Space>
              ) : (
                <span style={{ color: '#ababab', fontSize: 13 }}>暂无属性数据</span>
              )}
            </div>
          </div>
        ) : (
          <span style={{ color: '#ababab' }}>暂无 1688 商品信息</span>
        )}
      </Card>

      <Card title="TEMU 映射结果">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="推荐类目">
              {preview.categories.length > 0 ? (
                <Select
                  value={selectedCategoryId}
                  onChange={onCategoryChange}
                  style={{ width: '100%' }}
                  options={preview.categories.map((category) => ({
                    value: category.id,
                    label: category.path ? `${category.label} · ${category.path}` : category.label,
                  }))}
                />
              ) : (
                <span style={{ color: '#ababab' }}>暂无推荐类目</span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="映射标题">{preview.mappedTitle || '-'}</Descriptions.Item>
            <Descriptions.Item label="映射图片数量">{preview.mappedImages.length} 张</Descriptions.Item>
            <Descriptions.Item label="SKU 映射数量">{preview.mappedSkuCount} 个</Descriptions.Item>
          </Descriptions>

          {preview.mappedImages.length > 0 ? (
            <div>
              <div className="sh-detail-section-title">映射图片</div>
              <div className="sh-thumb-grid">
                {preview.mappedImages.map((image, index) => (
                  <Image
                    key={`${image}-${index}`}
                    src={proxyUrl(image)}
                    alt={`映射图 ${index + 1}`}
                    width={88}
                    height={88}
                    className="sh-thumb"
                  />
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <div className="sh-detail-section-title">映射属性</div>
            {preview.mappedAttributes.length > 0 ? (
              <Space size={[6, 6]} wrap>
                {preview.mappedAttributes.map((attribute) => (
                  <Tag color="processing" key={`${attribute.name}-${attribute.value}`}>
                    {attribute.name}: {attribute.value}
                  </Tag>
                ))}
              </Space>
            ) : (
              <span style={{ color: '#ababab', fontSize: 13 }}>暂无映射属性</span>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
