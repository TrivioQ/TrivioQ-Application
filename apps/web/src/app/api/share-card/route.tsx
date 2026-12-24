import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';

export const runtime = 'edge';

// Lines arrive pre-localized from the client; clamp them so the endpoint can't be
// used to render arbitrary long text.
const clamp = (v: string | null, max = 80) => (v ?? '').slice(0, max);

/**
 * GET /api/share-card?category=…&result=correct|incorrect&l1=…&l2=…&l3=…&cta=…
 * Renders a 1080×1080 PNG result card for sharing (Web Share API / download).
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const correct = q.get('result') === 'correct';

  // Same tiles as the drop card, with a tick or a cross on the front one.
  const tile = { position: 'absolute' as const, width: 170, height: 170, borderRadius: 46, display: 'flex', alignItems: 'center', justifyContent: 'center' };

  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 90, background: '#0B4F49', color: '#FFFFFF', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: 76, fontWeight: 900 }}>TrivioQ</div>
        <div style={{ fontSize: 40, color: '#CDE6E3', marginTop: 8 }}>{clamp(q.get('category'), 40)}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', position: 'relative', width: 270, height: 216 }}>
          <div style={{ ...tile, left: 90, top: 0, background: '#FFC9A8' }} />
          <div style={{ ...tile, left: 0, top: 46, background: '#FF8A3D' }}>
            <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="#2B1003" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d={correct ? 'M20 6 9 17l-5-5' : 'M18 6 6 18M6 6l12 12'} />
            </svg>
          </div>
        </div>
        <div style={{ fontSize: 76, fontWeight: 800, marginTop: 44 }}>{clamp(q.get('l1'))}</div>
        <div style={{ fontSize: 46, color: '#CDE6E3', marginTop: 14 }}>{clamp(q.get('l2'))}</div>
        {q.get('l3') ? <div style={{ fontSize: 46, color: '#FFC9A8', marginTop: 10, fontWeight: 700 }}>{clamp(q.get('l3'))}</div> : null}
      </div>
      <div style={{ display: 'flex', fontSize: 36, color: '#CDE6E3', borderTop: '2px solid #2A716A', paddingTop: 30 }}>{clamp(q.get('cta'), 100)}</div>
    </div>,
    { width: 1080, height: 1080 },
  );
}
