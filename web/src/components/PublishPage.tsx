'use client';

import { useMemo, useState } from 'react';
import { Alert, Button, Card, Input, Result, Space, Spin, Tag, Typography, message } from 'antd';
import { EyeOutlined, LinkOutlined, RocketOutlined, CloudDownloadOutlined } from '@ant-design/icons';
import { PublishPreviewPanel, normalizePreviewData, type PublishPreviewModel } from './publishShared';

interface PublishResult {
  success?: boolean;
  goods_id?: string | number;
  step?: string;
  warnings?: string[];
  message?: string;
}

const extractItemId = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return '';

  const directMatch = trimmed.match(/^\d{6,}$/);
  if (directMatch) return directMatch[0];

  try {
    const url = new URL(trimmed);
    const offerMatch = url.pathname.match(/offer\/(\d+)/i);
    if (offerMatch) return offerMatch[1];

    const searchKeys = ['offerId', 'offer_id', 'itemId', 'item_id', 'id'];
    for (const key of searchKeys) {
      const candidate = url.searchParams.get(key);
      if (candidate && /^\d{6,}$/.test(candidate)) return candidate;
    }
  } catch {
    // Fall through to generic numeric extraction for partial URLs.
  }

  const fallback = trimmed.match(/(\d{6,})/);
  return fallback?.[1] || '';
};

export default function PublishPage() {
  const [inputValue, setInputValue] = useState('');
  const [preview, setPreview] = useState<PublishPreviewModel | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>();
  const [previewLoading, setPreviewLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [result, setResult] = useState<PublishResult | null>(null);

  // Support both collect_id (from plugin) and item_id (from URL)
  const isCollectId = /^[a-f0-9]{8}$/i.test(inputValue.trim());
  const itemId = useMemo(() => extractItemId(inputValue), [inputValue]);
  const categoryReady = !!selectedCategoryId;

  const handlePreview = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      message.warning('请输入 1688 商品 ID/URL 或采集 ID');
      return;
    }

    setPreviewLoading(true);
    setResult(null);
    try {
      const params = isCollectId
        ? `collect_id=${encodeURIComponent(trimmed)}`
        : `item_id=${encodeURIComponent(itemId)}`;
      const response = await fetch(`/api/publish/preview/?${params}`);
      const json = await response.json();
      if (!response.ok || json.code !== 0) throw new Error(json.message || '获取预览失败');

      const normalized = normalizePreviewData(json.data);
      setPreview(normalized);
      setSelectedCategoryId(normalized.categories[0]?.id);
    } catch (error) {
      setPreview(null);
      message.error(error instanceof Error ? error.message : '获取预览失败');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!itemId) {
      message.warning('请输入有效的 1688 商品 ID 或 URL');
      return;
    }
    if (!selectedCategoryId) {
      message.warning('请先选择推荐类目');
      return;
    }

    setPublishing(true);
    setResult(null);
    try {
      const response = await fetch('/api/publish/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item_id: itemId,
          target_category_id: Number(selectedCategoryId),
        }),
      });
      const json = await response.json();
      if (!response.ok || json.code !== 0) throw new Error(json.message || '上架失败');
      setResult(json.data || { success: true });
      message.success('商品已提交上架');
    } catch (error) {
      const messageText = error instanceof Error ? error.message : '上架失败';
      setResult({ success: false, message: messageText });
      message.error(messageText);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Spin spinning={previewLoading || publishing} tip={previewLoading ? '生成预览中...' : '提交上架中...'}>
      <div className="sh-page-stack">
        <Card className="sh-card" bodyStyle={{ padding: 24 }}>
          <div className="sh-hero-panel" style={{ gridTemplateColumns: 'minmax(320px, 1.15fr) 1.85fr' }}>
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20 }}>
              <div>
                <div className="sh-page-title">一键上架</div>
                <p className="sh-hero-desc">
                  支持直接输入 1688 商品 ID 或完整链接。系统会先生成采集与映射预览，再按选定类目提交到 TEMU。
                </p>
              </div>
              <Space size={[8, 8]} wrap>
                <Tag color={itemId ? 'success' : 'default'}>{itemId ? `识别商品 ID ${itemId}` : '等待输入'}</Tag>
                <Tag>{preview?.categories.length || 0} 个推荐类目</Tag>
                <Tag>{preview?.mappedImages.length || 0} 张映射图片</Tag>
              </Space>
              <div style={{ marginTop: 12, padding: '12px 16px', background: '#f9fafb', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>🖐️ Chrome 采集插件</div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  在1688页面一键采集商品数据到 SuperHand，避免服务器IP被风控。
                </Typography.Text>
                <div style={{ marginTop: 8 }}>
                  <a href="/superhand-extension.zip" download>
                    <Button size="small" icon={<CloudDownloadOutlined />}>
                      下载插件
                    </Button>
                  </a>
                </div>
              </div>
            </div>

            <Card
              bordered={false}
              style={{ background: '#f9fafb' }}
              bodyStyle={{ padding: 20 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <LinkOutlined style={{ color: 'var(--text-tertiary)' }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>商品 ID / URL</span>
              </div>
              <Space.Compact style={{ width: '100%' }}>
                <Input
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  placeholder="输入 1688 商品 ID，或 https://detail.1688.com/offer/123456.html"
                  onPressEnter={handlePreview}
                />
                <Button onClick={handlePreview} disabled={!itemId}>
                  <EyeOutlined /> 预览
                </Button>
              </Space.Compact>
              <div style={{ marginTop: 10 }}>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  输入 1688 商品 ID/URL，或插件采集后返回的采集 ID（8位十六进制）。
                </Typography.Text>
              </div>
              {inputValue.trim() && !itemId ? (
                <Alert style={{ marginTop: 14 }} type="warning" showIcon message="未识别到有效商品 ID" />
              ) : null}
              {preview ? (
                <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                  <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                    已加载映射预览，选择类目后可以直接提交。
                  </div>
                  <Button type="primary" icon={<RocketOutlined />} onClick={handlePublish} disabled={!categoryReady}>
                    确认上架
                  </Button>
                </div>
              ) : null}
            </Card>
          </div>
        </Card>

        {preview ? (
          <PublishPreviewPanel
            preview={preview}
            selectedCategoryId={selectedCategoryId}
            onCategoryChange={setSelectedCategoryId}
          />
        ) : null}

        {result ? (
          result.success ? (
            <Result
              status="success"
              title={result.message || '上架成功'}
              subTitle={result.goods_id ? `TEMU 商品 ID: ${result.goods_id}` : undefined}
              extra={
                result.warnings && result.warnings.length > 0 ? (
                  <Space direction="vertical" size={6}>
                    {result.warnings.map((warning) => (
                      <Alert key={warning} type="warning" showIcon message={warning} />
                    ))}
                  </Space>
                ) : undefined
              }
            />
          ) : (
            <Result
              status="error"
              title={result.message || '上架失败'}
              subTitle={result.step ? `失败步骤: ${result.step}` : undefined}
            />
          )
        ) : null}
      </div>
    </Spin>
  );
}
