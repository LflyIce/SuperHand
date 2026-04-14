'use client';

import { useState } from 'react';
import { Card, Input, Button, Descriptions, Image, Result, Spin, message } from 'antd';
import { RocketOutlined, EyeOutlined, LinkOutlined } from '@ant-design/icons';

export default function PublishPage() {
  const [itemId, setItemId] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [preview, setPreview] = useState<any>(null);

  const handlePreview = async () => {
    if (!itemId.trim()) return;
    setLoading(true);
    setPreview(null);
    setResult(null);
    try {
      const resp = await fetch(`/api/publish/preview/?item_id=${encodeURIComponent(itemId)}`);
      const data = await resp.json();
      setPreview(data.data);
    } catch (e: any) {
      setResult({ success: false, message: e.message });
    }
    setLoading(false);
  };

  const handlePublish = async () => {
    if (!itemId.trim()) return;
    setLoading(true);
    setPreview(null);
    setResult(null);
    try {
      const resp = await fetch('/api/publish/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: itemId }),
      });
      const data = await resp.json();
      setResult(data.data);
    } catch (e: any) {
      setResult({ success: false, message: e.message });
    }
    setLoading(false);
  };

  return (
    <Spin spinning={loading} tip="处理中...">
      <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ padding: '24px 0 8px' }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.3px', marginBottom: 4 }}>一键上架</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>输入 1688 商品 ID，自动采集并上架到 TEMU</p>
        </div>

        <Card className="sh-card" bodyStyle={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <LinkOutlined style={{ color: 'var(--text-tertiary)', fontSize: 13 }} />
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>商品 ID</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Input
              value={itemId}
              onChange={e => setItemId(e.target.value)}
              placeholder="输入 1688 商品 ID，如 1017147276055"
              onPressEnter={handlePreview}
              style={{ flex: 1 }}
            />
            <Button onClick={handlePreview} disabled={!itemId.trim()}>
              <EyeOutlined /> 预览
            </Button>
            <Button type="primary" onClick={handlePublish} disabled={!itemId.trim()}>
              <RocketOutlined /> 上架
            </Button>
          </div>
        </Card>

        {preview?.alibaba && (
          <Card className="sh-card" title={<span style={{ fontSize: 13, fontWeight: 600 }}>预览结果</span>} bodyStyle={{ padding: 20 }}>
            <div style={{ display: 'flex', gap: 20 }}>
              <div style={{ flex: 1 }}>
                <Descriptions column={1} size="small" bordered>
                  <Descriptions.Item label="1688 标题">{preview.alibaba.title}</Descriptions.Item>
                  <Descriptions.Item label="商品 ID"><code style={{ fontSize: 12, background: 'var(--divider)', padding: '1px 4px', borderRadius: 3 }}>{preview.alibaba.offer_id}</code></Descriptions.Item>
                  <Descriptions.Item label="价格">¥{preview.alibaba.price}</Descriptions.Item>
                  <Descriptions.Item label="SKU 数量">{preview.mapped_sku_count} 个</Descriptions.Item>
                  <Descriptions.Item label="TEMU 标题">{preview.mapped_title}</Descriptions.Item>
                </Descriptions>
              </div>
              <div style={{ width: 240 }}>
                <div style={{ marginBottom: 6, color: 'var(--text-tertiary)', fontSize: 11, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.3px' }}>商品图片</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {(preview.mapped_images || []).map((img: string, i: number) => (
                    <Image key={i} src={img} width={72} height={72} style={{ borderRadius: 6, objectFit: 'cover' }} />
                  ))}
                </div>
              </div>
            </div>
          </Card>
        )}

        {result && (
          result.success ? (
            <Result status="success" title={result.message || '上架成功'}
              subTitle={result.goods_id ? `商品 ID: ${result.goods_id}` : undefined}
              extra={result.warnings?.length > 0 && (
                <div style={{ textAlign: 'left', maxWidth: 360, margin: '0 auto' }}>
                  {result.warnings.map((w: string, i: number) => (
                    <div key={i} style={{ color: 'var(--orange)', marginBottom: 3, fontSize: 12 }}>⚠ {w}</div>
                  ))}
                </div>
              )}
            />
          ) : (
            <Result status="error" title={result.message || '上架失败'}
              subTitle={result.step ? `步骤: ${result.step}` : undefined} />
          )
        )}
      </div>
    </Spin>
  );
}
