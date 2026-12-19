/**
 * ตัววาดภาพประกอบศิลปะไทยและลายไทยด้วย HTML5 Canvas (โฮสต์เอง 100%)
 * ใช้ร่วมกันระหว่างมุม "ชมศิลป์" และมุม "ลับสมอง" (โหมดทายลวดลายศิลป์ไทย)
 */

/**
 * วาดกรอบทองสองชั้นแบบไทย
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {string} outerColor
 * @param {string} innerColor
 */
function drawThaiFrame(ctx, width, height, outerColor, innerColor) {
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  ctx.strokeStyle = innerColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(38, 38, width - 76, height - 76);

  // จุดประดับมุมทั้ง 4 ด้าน
  const corners = [
    [54, 54],
    [width - 54, 54],
    [54, height - 54],
    [width - 54, height - 54]
  ];
  ctx.fillStyle = innerColor;
  for (const [x, y] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * วาดลายกนกเปลว (ลายรดน้ำทองบนพื้นรักดำ)
 */
function drawKanok(ctx, width, height) {
  ctx.fillStyle = '#1D1510';
  ctx.fillRect(0, 0, width, height);
  drawThaiFrame(ctx, width, height, '#C89B3C', '#F2D27A');

  const cx = width / 2;
  const cy = height / 2 + 30;

  ctx.save();
  ctx.translate(cx, cy);

  // ฐานกลีบล่าง
  ctx.fillStyle = '#D9A844';
  ctx.beginPath();
  ctx.moveTo(-120, 90);
  ctx.quadraticCurveTo(0, 50, 120, 90);
  ctx.quadraticCurveTo(0, 118, -120, 90);
  ctx.fill();

  // เปลวกนกตัวที่ 1 (ตัวเอก)
  ctx.fillStyle = '#F2CF74';
  ctx.strokeStyle = '#8A5A00';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-60, 75);
  ctx.bezierCurveTo(-110, -20, -25, -130, 35, -185);
  ctx.bezierCurveTo(18, -105, 58, -55, 22, 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // เปลวกนกตัวที่ 2 (ตัวรองซ้าย)
  ctx.fillStyle = '#DFB250';
  ctx.beginPath();
  ctx.moveTo(-70, 72);
  ctx.bezierCurveTo(-155, 10, -145, -90, -70, -135);
  ctx.bezierCurveTo(-92, -68, -62, -25, -42, 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // เปลวกนกตัวที่ 3 (ตัวยอดขวา)
  ctx.fillStyle = '#E8BE5E';
  ctx.beginPath();
  ctx.moveTo(28, 66);
  ctx.bezierCurveTo(118, 18, 148, -65, 92, -130);
  ctx.bezierCurveTo(96, -65, 65, -22, 10, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // เส้นแกนอ่อนช้อยด้านใน
  ctx.strokeStyle = '#6B4200';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, 52);
  ctx.quadraticCurveTo(-20, -55, 18, -140);
  ctx.stroke();

  ctx.restore();
}

/**
 * วาดลายประจำยาม (ลายสี่กลีบสมมาตร 4 ทิศ)
 */
function drawPrachamYam(ctx, width, height) {
  ctx.fillStyle = '#4B161E';
  ctx.fillRect(0, 0, width, height);
  drawThaiFrame(ctx, width, height, '#D9A844', '#F5DA8B');

  const cx = width / 2;
  const cy = height / 2;

  ctx.save();
  ctx.translate(cx, cy);

  // กรอบขนมเปียกปูนด้านนอก
  ctx.strokeStyle = '#F2CF74';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -175);
  ctx.lineTo(175, 0);
  ctx.lineTo(0, 175);
  ctx.lineTo(-175, 0);
  ctx.closePath();
  ctx.stroke();

  // กลีบสี่ทิศสมมาตร
  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((Math.PI / 2) * i);
    ctx.fillStyle = '#E8BE5E';
    ctx.strokeStyle = '#6B4200';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.bezierCurveTo(-56, -72, -48, -126, 0, -158);
    ctx.bezierCurveTo(48, -126, 56, -72, 0, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // กลีบเล็กแทรกมุมเฉียง
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#C98A3A';
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.quadraticCurveTo(-24, -75, 0, -108);
    ctx.quadraticCurveTo(24, -75, 0, -36);
    ctx.fill();
    ctx.restore();
  }

  // เกสรกลางสี่เหลี่ยมมน
  ctx.fillStyle = '#7A232D';
  ctx.strokeStyle = '#F7DF94';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F7DF94';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * วาดดอกบัวไทยกลีบซ้อนเหนือผิวน้ำสงบ
 */
function drawLotus(ctx, width, height) {
  ctx.fillStyle = '#E9F4F2';
  ctx.fillRect(0, 0, width, height);
  drawThaiFrame(ctx, width, height, '#1B4D3E', '#C89B54');

  // ผิวน้ำด้านล่าง
  ctx.fillStyle = '#CBE4DF';
  ctx.fillRect(42, height * 0.66, width - 84, height * 0.34 - 42);

  // ริ้วน้ำอ่อนโยน
  ctx.strokeStyle = '#538E82';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i += 1) {
    const y = height * 0.75 + i * 28;
    ctx.beginPath();
    ctx.moveTo(width * 0.25 + i * 25, y);
    ctx.quadraticCurveTo(width / 2, y + 10, width * 0.75 - i * 25, y);
    ctx.stroke();
  }

  const cx = width / 2;
  const cy = height * 0.62;

  ctx.save();
  ctx.translate(cx, cy);

  // ใบบัวเขียวเข้มซ้าย-ขวา
  ctx.fillStyle = '#1E663E';
  ctx.beginPath();
  ctx.ellipse(-115, 22, 85, 26, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(115, 22, 85, 26, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // กลีบนอกสีชมพูเข้ม
  const petals = [
    { angle: -0.95, len: 135, spread: 42, color: '#B8475C' },
    { angle: 0.95, len: 135, spread: 42, color: '#B8475C' },
    { angle: -0.5, len: 160, spread: 46, color: '#CF6378' },
    { angle: 0.5, len: 160, spread: 46, color: '#CF6378' },
    { angle: 0, len: 185, spread: 54, color: '#A33248' }
  ];

  for (const p of petals) {
    ctx.save();
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#6B1C2B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(-p.spread, -p.len * 0.52, 0, -p.len);
    ctx.quadraticCurveTo(p.spread, -p.len * 0.52, 0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // เกสรทองกลางดอก
  ctx.fillStyle = '#F6D07A';
  ctx.beginPath();
  ctx.arc(0, -32, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * วาดช่อฟ้า ใบระกา และหน้าบันพระอุโบสถไทยยามเย็น
 */
function drawChofa(ctx, width, height) {
  ctx.fillStyle = '#FFF3DC';
  ctx.fillRect(0, 0, width, height);
  drawThaiFrame(ctx, width, height, '#8A5A00', '#C89B54');

  // ดวงอาทิตย์อ่อนๆ ด้านหลัง
  ctx.fillStyle = '#F8DFAA';
  ctx.beginPath();
  ctx.arc(width / 2, height * 0.52, 145, 0, Math.PI * 2);
  ctx.fill();

  const cx = width / 2;

  // หลังคาชั้นลด 2 ชั้น
  ctx.fillStyle = '#7A232D';
  ctx.strokeStyle = '#C89B3C';
  ctx.lineWidth = 6;

  // ชั้นล่าง
  ctx.beginPath();
  ctx.moveTo(cx, 175);
  ctx.lineTo(cx + 275, 395);
  ctx.lineTo(cx - 275, 395);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // หน้าบันสีทองด้านใน
  ctx.fillStyle = '#D9A844';
  ctx.beginPath();
  ctx.moveTo(cx, 210);
  ctx.lineTo(cx + 215, 378);
  ctx.lineTo(cx - 215, 378);
  ctx.closePath();
  ctx.fill();

  // เส้นซุ้มด้านในหน้าบัน
  ctx.strokeStyle = '#5A3921';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, 240);
  ctx.lineTo(cx + 150, 362);
  ctx.lineTo(cx - 150, 362);
  ctx.closePath();
  ctx.stroke();

  // ช่อฟ้าปลายอ่อนช้อยบนยอด
  ctx.fillStyle = '#F2CF74';
  ctx.strokeStyle = '#6B4200';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 16, 185);
  ctx.quadraticCurveTo(cx - 10, 108, cx + 18, 68);
  ctx.quadraticCurveTo(cx + 26, 128, cx + 16, 185);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // หางหงส์ซ้าย-ขวา
  ctx.beginPath();
  ctx.moveTo(cx - 275, 395);
  ctx.quadraticCurveTo(cx - 312, 365, cx - 295, 326);
  ctx.quadraticCurveTo(cx - 270, 355, cx - 252, 395);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 275, 395);
  ctx.quadraticCurveTo(cx + 312, 365, cx + 295, 326);
  ctx.quadraticCurveTo(cx + 270, 355, cx + 252, 395);
  ctx.fill();
  ctx.stroke();

  // ฐานเสาอุโบสถ
  ctx.fillStyle = '#FBF5E6';
  ctx.strokeStyle = '#5A3921';
  ctx.lineWidth = 4;
  ctx.fillRect(cx - 205, 395, 410, 62);
  ctx.strokeRect(cx - 205, 395, 410, 62);
}

/**
 * วาดลายน้ำไหลผ้าทอไทย 4 ภาค
 */
function drawWaveTextile(ctx, width, height) {
  ctx.fillStyle = '#FBF5E6';
  ctx.fillRect(0, 0, width, height);
  drawThaiFrame(ctx, width, height, '#185485', '#C89B54');

  const bands = [
    { y: 120, color: '#185485', amp: 24 },
    { y: 185, color: '#C89B3C', amp: 22 },
    { y: 255, color: '#7A232D', amp: 28 },
    { y: 325, color: '#1B4D3E', amp: 22 },
    { y: 390, color: '#185485', amp: 24 }
  ];

  for (const band of bands) {
    ctx.strokeStyle = band.color;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 75; x <= width - 75; x += 20) {
      const y = band.y + Math.sin((x - 75) * 0.025) * band.amp;
      if (x === 75) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // จุดทอขิตประดับตามแนวคลื่น
    ctx.fillStyle = '#FBF5E6';
    for (let x = 115; x <= width - 115; x += 80) {
      const y = band.y + Math.sin((x - 75) * 0.025) * band.amp;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * วาดภาพประกอบศิลปะไทยตามรหัสลายที่กำหนด
 * @param {HTMLCanvasElement} canvas
 * @param {string} motifKey
 */
export function renderThaiArtMotif(canvas, motifKey) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  if (motifKey === 'kanok') {
    drawKanok(ctx, width, height);
  } else if (motifKey === 'pracham-yam') {
    drawPrachamYam(ctx, width, height);
  } else if (motifKey === 'lotus') {
    drawLotus(ctx, width, height);
  } else if (motifKey === 'chofa') {
    drawChofa(ctx, width, height);
  } else {
    drawWaveTextile(ctx, width, height);
  }
}
