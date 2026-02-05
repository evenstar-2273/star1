Page({
  data: {
    fullName: "你怎么来了",
    renderedName: [],
    snowList: [],
    canvasCtx: null,
    windowWidth: 0,
    windowHeight: 0,
    animationTimer: null
  },
  onReady() {
    const systemInfo = wx.getSystemInfoSync();
    this.setData({
      windowWidth: systemInfo.windowWidth,
      windowHeight: systemInfo.windowHeight
    });
    this.initSnowCanvas();
    this.renderNameByChar();
  },
  initSnowCanvas() {
    const query = wx.createSelectorQuery().in(this);
    query.select('#snowCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');
        canvas.width = this.data.windowWidth;
        canvas.height = this.data.windowHeight;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        this.setData({ canvasCtx: ctx });
        this.createSnowList(40); // 保持少量雪花，突出玫瑰
        this.drawSnow(canvas);
      });
  },
  createSnowList(count) {
    const snowList = [];
    const { windowWidth, windowHeight } = this.data;
    for (let i = 0; i < count; i++) {
      const size = Math.random() * 6 + 2; // 雪花大小2-8px，更自然
      snowList.push({
        x: Math.random() * windowWidth,
        y: Math.random() * windowHeight,
        size,
        dy: Math.random() * 1.2 + 0.3 + (size / 8), // 飘落速度随大小变化
        dx: Math.random() * 1.2 - 0.6, // 横向飘移幅度减小，更自然
        opacity: Math.random() * 0.7 + 0.2, // 透明度0.2-0.9
        swing: Math.random() * 0.015 - 0.0075, // 摆动幅度减小
        swingAngle: 0
      });
    }
    this.setData({ snowList });
  },
  /**
   * 核心重构：经典六角分支雪花（分形结构，真实雪花样式）
   * 步骤：主六角形 → 每个角延伸分支 → 分支再细化，模拟经典雪花
   */
  drawClassicSnow(ctx, x, y, size, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = opacity; // 雪花透明度

    // 雪花主色：白色+轻微蓝调，更真实
    const snowColor = `rgba(255, 255, 255, ${opacity})`;
    ctx.fillStyle = snowColor;
    ctx.strokeStyle = snowColor;
    ctx.lineWidth = 1;

    // -------------------------- 绘制经典雪花的6个主分支 --------------------------
    const branchLength = size * 0.8; // 主分支长度
    for (let i = 0; i < 6; i++) {
      ctx.save();
      const angle = (i * 60 * Math.PI) / 180; // 6个方向，每60°一个分支
      ctx.rotate(angle);

      // 主分支（中间粗，两端细）
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -branchLength);
      ctx.lineWidth = size * 0.2; // 分支宽度随雪花大小变化
      ctx.stroke();

      // -------------------------- 主分支上的二级小分支（经典雪花核心） --------------------------
      // 左侧小分支
      ctx.save();
      ctx.translate(0, -branchLength * 0.5); // 主分支中点
      ctx.rotate(Math.PI / 6); // 30°夹角
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -branchLength * 0.4);
      ctx.lineWidth = size * 0.15;
      ctx.stroke();
      ctx.restore();

      // 右侧小分支
      ctx.save();
      ctx.translate(0, -branchLength * 0.5);
      ctx.rotate(-Math.PI / 6); // -30°夹角
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -branchLength * 0.4);
      ctx.lineWidth = size * 0.15;
      ctx.stroke();
      ctx.restore();

      // -------------------------- 分支末端的三级细分支 --------------------------
      ctx.save();
      ctx.translate(0, -branchLength); // 主分支末端
      ctx.rotate(Math.PI / 4); // 45°夹角
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -branchLength * 0.2);
      ctx.lineWidth = size * 0.1;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(0, -branchLength);
      ctx.rotate(-Math.PI / 4); // -45°夹角
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -branchLength * 0.2);
      ctx.lineWidth = size * 0.1;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    // -------------------------- 雪花中心小圆（收尾，更完整） --------------------------
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  },
  /**
   * 立体玫瑰绘制（完全保留，无修改）
   */
  drawReal3DRose(ctx) {
    const { windowWidth, windowHeight } = this.data;
    const centerX = windowWidth / 2;
    const centerY = windowHeight / 2 + 130;
    const baseSize = 90;

    ctx.save();
    ctx.translate(centerX, centerY);

    // 光影参数
    const lightAngle = Math.PI / 4;
    const shadowColor = 'rgba(100, 0, 20, 0.3)';

    // 外层花瓣（靠后，大且舒展，无重叠）
    const outerPetalGradients = [
      { angle: 0, light: '#ff99aa', dark: '#ff6688' },
      { angle: Math.PI/5, light: '#ff8899', dark: '#ff5577' },
      { angle: 2*Math.PI/5, light: '#ff7788', dark: '#ff4466' },
      { angle: 3*Math.PI/5, light: '#ff8899', dark: '#ff5577' },
      { angle: 4*Math.PI/5, light: '#ff99aa', dark: '#ff6688' },
    ];

    outerPetalGradients.forEach((petal, idx) => {
      ctx.save();
      ctx.rotate(petal.angle);
      
      ctx.beginPath();
      ctx.moveTo(0, -baseSize * 0.1);
      ctx.bezierCurveTo(
        -baseSize * 0.6, -baseSize * 0.9,
        -baseSize * 1.0, -baseSize * 0.1,
        -baseSize * 0.2, baseSize * 0.3
      );
      ctx.bezierCurveTo(
        baseSize * 0.8, -baseSize * 0.2,
        baseSize * 0.5, -baseSize * 0.9,
        0, -baseSize * 0.1
      );
      ctx.closePath();

      const gradient = ctx.createRadialGradient(
        -baseSize * 0.1, -baseSize * 0.2, 0,
        -baseSize * 0.1, -baseSize * 0.2, baseSize * 0.6
      );
      gradient.addColorStop(0, petal.light);
      gradient.addColorStop(1, petal.dark);
      
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = 5;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
      
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.restore();
    });

    // 中层花瓣（中间层，稍小，角度错开外层）
    const midPetalGradients = [
      { angle: Math.PI/10, light: '#ff7788', dark: '#ff4466' },
      { angle: 3*Math.PI/10, light: '#ff6677', dark: '#ff3355' },
      { angle: 5*Math.PI/10, light: '#ff5566', dark: '#ff2244' },
      { angle: 7*Math.PI/10, light: '#ff6677', dark: '#ff3355' },
      { angle: 9*Math.PI/10, light: '#ff7788', dark: '#ff4466' },
    ];

    midPetalGradients.forEach((petal, idx) => {
      ctx.save();
      ctx.rotate(petal.angle);
      
      ctx.beginPath();
      ctx.moveTo(0, -baseSize * 0.2);
      ctx.bezierCurveTo(
        -baseSize * 0.4, -baseSize * 0.8,
        -baseSize * 0.7, -baseSize * 0.2,
        -baseSize * 0.1, baseSize * 0.1
      );
      ctx.bezierCurveTo(
        baseSize * 0.6, -baseSize * 0.3,
        baseSize * 0.3, -baseSize * 0.8,
        0, -baseSize * 0.2
      );
      ctx.closePath();

      const gradient = ctx.createRadialGradient(
        0, -baseSize * 0.3, 0,
        0, -baseSize * 0.3, baseSize * 0.5
      );
      gradient.addColorStop(0, petal.light);
      gradient.addColorStop(1, petal.dark);
      
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.restore();
    });

    // 内层花瓣（最靠前，小且紧凑，无重叠）
    const innerPetalGradients = [
      { angle: 0, light: '#ff5566', dark: '#ff2244' },
      { angle: Math.PI/3, light: '#ff4455', dark: '#ff1133' },
      { angle: 2*Math.PI/3, light: '#ff5566', dark: '#ff2244' },
    ];

    innerPetalGradients.forEach((petal, idx) => {
      ctx.save();
      ctx.rotate(petal.angle);
      
      ctx.beginPath();
      ctx.moveTo(0, -baseSize * 0.4);
      ctx.bezierCurveTo(
        -baseSize * 0.2, -baseSize * 0.6,
        -baseSize * 0.3, -baseSize * 0.3,
        0, -baseSize * 0.1
      );
      ctx.bezierCurveTo(
        baseSize * 0.3, -baseSize * 0.3,
        baseSize * 0.2, -baseSize * 0.6,
        0, -baseSize * 0.4
      );
      ctx.closePath();

      const gradient = ctx.createRadialGradient(
        0, -baseSize * 0.4, 0,
        0, -baseSize * 0.4, baseSize * 0.3
      );
      gradient.addColorStop(0, petal.light);
      gradient.addColorStop(1, petal.dark);
      
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = 2;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.restore();
    });

    // 花萼（立体，包裹玫瑰底部）
    ctx.save();
    const calyxColor = '#2a9d8f';
    const calyxGradient = ctx.createLinearGradient(
      -baseSize * 0.3, baseSize * 0.2,
      baseSize * 0.3, baseSize * 0.4
    );
    calyxGradient.addColorStop(0, '#33b39b');
    calyxGradient.addColorStop(1, '#218272');

    // 花萼片（4片，角度错开，无重叠）
    const calyxAngles = [0, Math.PI/2, Math.PI, 3*Math.PI/2];
    calyxAngles.forEach(angle => {
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, baseSize * 0.2);
      ctx.bezierCurveTo(
        -baseSize * 0.2, baseSize * 0.4,
        -baseSize * 0.3, baseSize * 0.1,
        0, baseSize * 0.35
      );
      ctx.fillStyle = calyxGradient;
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();

    // 花茎（立体，有粗细变化）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, baseSize * 0.35);
    ctx.quadraticCurveTo(
      -baseSize * 0.05, baseSize * 1.2,
      -baseSize * 0.08, baseSize * 1.2
    );
    ctx.quadraticCurveTo(
      0, baseSize * 1.3,
      baseSize * 0.08, baseSize * 1.2
    );
    ctx.quadraticCurveTo(
      baseSize * 0.05, baseSize * 1.2,
      0, baseSize * 0.35
    );
    ctx.closePath();
    
    const stemGradient = ctx.createLinearGradient(
      -baseSize * 0.08, baseSize * 0.35,
      baseSize * 0.08, baseSize * 1.2
    );
    stemGradient.addColorStop(0, '#33b39b');
    stemGradient.addColorStop(1, '#218272');
    ctx.fillStyle = stemGradient;
    ctx.fill();
    ctx.restore();

    // 叶子（立体，有叶脉）
    // 左叶子
    ctx.save();
    ctx.rotate(-Math.PI/4);
    ctx.beginPath();
    ctx.moveTo(0, baseSize * 0.6);
    ctx.quadraticCurveTo(
      -baseSize * 0.7, baseSize * 0.8,
      -baseSize * 0.9, baseSize * 0.4
    );
    ctx.quadraticCurveTo(
      -baseSize * 0.4, baseSize * 0.7,
      0, baseSize * 0.6
    );
    ctx.closePath();
    
    const leafGradient = ctx.createLinearGradient(
      -baseSize * 0.9, baseSize * 0.4,
      0, baseSize * 0.6
    );
    leafGradient.addColorStop(0, '#218272');
    leafGradient.addColorStop(1, '#33b39b');
    ctx.fillStyle = leafGradient;
    ctx.fill();
    
    // 叶脉
    ctx.beginPath();
    ctx.moveTo(0, baseSize * 0.6);
    ctx.quadraticCurveTo(
      -baseSize * 0.4, baseSize * 0.7,
      -baseSize * 0.7, baseSize * 0.5
    );
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#1a6e5e';
    ctx.stroke();
    ctx.restore();

    // 右叶子
    ctx.save();
    ctx.rotate(Math.PI/4);
    ctx.beginPath();
    ctx.moveTo(0, baseSize * 0.6);
    ctx.quadraticCurveTo(
      baseSize * 0.7, baseSize * 0.8,
      baseSize * 0.9, baseSize * 0.4
    );
    ctx.quadraticCurveTo(
      baseSize * 0.4, baseSize * 0.7,
      0, baseSize * 0.6
    );
    ctx.closePath();
    
    const leafGradient2 = ctx.createLinearGradient(
      0, baseSize * 0.6,
      baseSize * 0.9, baseSize * 0.4
    );
    leafGradient2.addColorStop(0, '#33b39b');
    leafGradient2.addColorStop(1, '#218272');
    ctx.fillStyle = leafGradient2;
    ctx.fill();
    
    // 叶脉
    ctx.beginPath();
    ctx.moveTo(0, baseSize * 0.6);
    ctx.quadraticCurveTo(
      baseSize * 0.4, baseSize * 0.7,
      baseSize * 0.7, baseSize * 0.5
    );
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#1a6e5e';
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  },
  /**
   * 雪花动画+玫瑰绘制（仅替换雪花绘制函数）
   */
  drawSnow(canvas) {
    const { canvasCtx, snowList, windowWidth, windowHeight } = this.data;
    canvasCtx.clearRect(0, 0, windowWidth, windowHeight);

    // 1. 绘制经典雪花（替换原简单雪花）
    snowList.forEach((snow, index) => {
      snow.y += snow.dy;
      snow.swingAngle += snow.swing;
      snow.x += snow.dx + Math.sin(snow.swingAngle) * 0.3;
      if (snow.y > windowHeight) {
        snow.y = -snow.size * 2;
        snow.x = Math.random() * windowWidth;
      }
      if (snow.x < -snow.size) {
        snow.x = windowWidth + snow.size;
      } else if (snow.x > windowWidth + snow.size) {
        snow.x = -snow.size;
      }
      // 调用新的经典雪花绘制函数
      this.drawClassicSnow(canvasCtx, snow.x, snow.y, snow.size, snow.opacity);
      this.data.snowList[index] = snow;
    });

    // 2. 绘制立体玫瑰（无修改）
    this.drawReal3DRose(canvasCtx);

    // 3. 动画帧
    const requestAnimFrame = canvas.requestAnimationFrame || ((callback) => {
      return setTimeout(callback, 16);
    });
    this.data.animationTimer = requestAnimFrame(() => {
      this.drawSnow(canvas);
    });
  },
  /**
   * 逐字渲染文字（保留）
   */
  renderNameByChar() {
    const { fullName } = this.data;
    let currentIndex = 0;
    const timer = setInterval(() => {
      if (currentIndex >= fullName.length) {
        clearInterval(timer);
        return;
      }
      const newRenderedName = fullName.substring(0, currentIndex + 1).split('');
      this.setData({ renderedName: newRenderedName });
      currentIndex++;
    }, 300);
  },
  /**
   * 页面卸载清理
   */
  onUnload() {
    const { animationTimer } = this.data;
    if (!animationTimer) return;
    if (this.data.canvasCtx?.canvas?.cancelAnimationFrame) {
      this.data.canvasCtx.canvas.cancelAnimationFrame(animationTimer);
    } else {
      clearTimeout(animationTimer);
    }
  }
});