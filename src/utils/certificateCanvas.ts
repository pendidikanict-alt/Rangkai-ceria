export interface CertificateData {
  profileName: string;
  institutionName?: string;
  totalStars: number;
  surahsCompleted: number;
  avgAccuracy: number;
  perfectSurahs: number;
  streakDays: number;
  dateText: string;
}

const CERT_BG_URL = '/src/assets/images/reward_certificate_bg_1798084513557.jpg';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadCertificatePng(data: CertificateData): Promise<void> {
  const width = 1600;
  const height = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung di perangkat ini.');

  // Base cream background
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, width, height);

  // Try loading geometric Islamic certificate background artwork
  try {
    const bg = await loadImage(CERT_BG_URL);
    const scale = Math.max(width / bg.width, height / bg.height) * 1.44;
    const dw = bg.width * scale;
    const dh = bg.height * scale;
    ctx.drawImage(bg, (width - dw) / 2, (height - dh) / 2, dw, dh);
  } catch {
    // Clean fallback geometric frame
    ctx.fillStyle = '#fbf8f1';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#139672';
    ctx.lineWidth = 14;
    drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 36);
    ctx.stroke();
    ctx.strokeStyle = '#e69512';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 68, 68, width - 136, height - 136, 26);
    ctx.stroke();
  }

  // Soft translucent card wash to guarantee sharp text contrast
  ctx.fillStyle = 'rgba(255, 253, 246, 0.82)';
  drawRoundedRect(ctx, 180, 145, width - 360, height - 290, 42);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Header title
  ctx.fillStyle = '#139672';
  ctx.font = '700 32px "Mali", system-ui, sans-serif';
  ctx.fillText('SERTIFIKAT MUROJAAH AL-QUR’AN', width / 2, 245);

  if (data.institutionName && data.institutionName.trim()) {
    ctx.fillStyle = '#bd770a';
    ctx.font = '700 24px "Mali", system-ui, sans-serif';
    ctx.fillText(data.institutionName.trim(), width / 2, 294);
  }

  // Recipient label
  ctx.fillStyle = '#49635a';
  ctx.font = '500 26px "Mali", system-ui, sans-serif';
  ctx.fillText('Diberikan dengan penuh syukur kepada', width / 2, 360);

  // Child name
  ctx.fillStyle = '#1f332c';
  ctx.font = '700 76px "Mali", system-ui, sans-serif';
  ctx.fillText(data.profileName.slice(0, 28), width / 2, 448);

  // Gold underline flourish
  ctx.strokeStyle = '#e69512';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 220, 504);
  ctx.lineTo(width / 2 + 220, 504);
  ctx.stroke();

  // Body description
  ctx.fillStyle = '#49635a';
  ctx.font = '500 26px "Mali", system-ui, sans-serif';
  ctx.fillText(
    'Atas ketekunan berlatih menyusun letak ayat dan memahami maknanya',
    width / 2,
    562
  );
  ctx.fillText(
    `di Rangkai Ayat Ceria dengan capaian ${data.totalStars} bintang dari ${data.surahsCompleted} surah.`,
    width / 2,
    604
  );

  // Metrics strip divider
  ctx.strokeStyle = '#d7e2db';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(310, 672);
  ctx.lineTo(width - 310, 672);
  ctx.stroke();

  ctx.fillStyle = '#1f332c';
  ctx.font = '700 25px "Mali", system-ui, sans-serif';
  ctx.fillText(
    `Akurasi ${data.avgAccuracy}%   ·   Mumtaz ${data.perfectSurahs} surah   ·   Streak ${data.streakDays} hari`,
    width / 2,
    720
  );

  ctx.fillStyle = '#6e877e';
  ctx.font = '600 22px "Mali", system-ui, sans-serif';
  ctx.fillText(`Rangkai Ayat Ceria   ·   ${data.dateText}`, width / 2, 772);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 1));
  if (!blob) throw new Error('Gagal membuat file gambar sertifikat.');

  const url = URL.createObjectURL(blob);
  const safeName = data.profileName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'anak';
  const a = document.createElement('a');
  a.href = url;
  a.download = `sertifikat-murojaah-${safeName}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
