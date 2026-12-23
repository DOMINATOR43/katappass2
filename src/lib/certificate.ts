export function downloadCompletionCertificate(opts: {
  studentName: string;
  title: string;
  subtitle: string;
  completionPct: number;
  filename?: string;
}): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep plum-mauve background
  const bg = ctx.createLinearGradient(0, 0, 1280, 800);
  bg.addColorStop(0, '#170f16');
  bg.addColorStop(0.5, '#2b1a28');
  bg.addColorStop(1, '#140c13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 800);

  // Soft radial mauve glow
  const glow = ctx.createRadialGradient(640, 260, 40, 640, 260, 560);
  glow.addColorStop(0, 'rgba(213, 163, 198, 0.22)');
  glow.addColorStop(1, 'rgba(213, 163, 198, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1280, 800);

  // Double gold/mauve frame
  ctx.strokeStyle = '#d5a3c6';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, 1196, 716);
  ctx.strokeStyle = 'rgba(230, 184, 216, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(58, 58, 1164, 684);

  // Corner accents
  const corners = [
    [42, 42],
    [1238, 42],
    [42, 758],
    [1238, 758],
  ];
  ctx.fillStyle = '#e6b8d8';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';

  // Brand Header
  ctx.fillStyle = '#d9a7ca';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('SAMIUL METHODS  •  SSC 2027 FRPB-27', 640, 145);

  // Main Title
  ctx.fillStyle = '#f6f0f4';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('Certificate of Achievement', 640, 232);

  // Thin divider
  ctx.strokeStyle = 'rgba(213, 163, 198, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(420, 265);
  ctx.lineTo(860, 265);
  ctx.stroke();

  // Presented to
  ctx.fillStyle = '#dcd0d8';
  ctx.font = '24px sans-serif';
  ctx.fillText('This certificate is proudly presented to', 640, 330);

  // Student Name
  const name = (opts.studentName || 'Student').trim();
  ctx.fillStyle = '#f0cfe6';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(name, 640, 412);

  // Achievement line
  ctx.fillStyle = '#dcd0d8';
  ctx.font = '24px sans-serif';
  ctx.fillText(opts.subtitle, 640, 476);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(opts.title, 640, 528);

  // Progress badge
  ctx.fillStyle = 'rgba(213, 163, 198, 0.16)';
  ctx.strokeStyle = 'rgba(213, 163, 198, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(490, 558, 300, 48, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f6f0f4';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Progress Completed: ${opts.completionPct}%`, 640, 589);

  // Footer signatures
  const dateStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#dcd0d8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(dateStr, 140, 675);
  ctx.strokeStyle = 'rgba(213, 163, 198, 0.45)';
  ctx.beginPath();
  ctx.moveTo(140, 690);
  ctx.lineTo(360, 690);
  ctx.stroke();
  ctx.fillStyle = '#a3959f';
  ctx.font = '16px sans-serif';
  ctx.fillText('Date Issued', 140, 718);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f0cfe6';
  ctx.font = 'italic bold 26px Georgia, serif';
  ctx.fillText('Samiul Sir', 1140, 675);
  ctx.strokeStyle = 'rgba(213, 163, 198, 0.45)';
  ctx.beginPath();
  ctx.moveTo(920, 690);
  ctx.lineTo(1140, 690);
  ctx.stroke();
  ctx.fillStyle = '#a3959f';
  ctx.font = '16px sans-serif';
  ctx.fillText('Founder, Samiul Methods', 1140, 718);

  const link = document.createElement('a');
  link.download = opts.filename || 'samiul-methods-certificate.png';
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}
