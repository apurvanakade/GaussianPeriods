// Visualization: Grouped roots with Gaussian periods
export class GaussianPeriodsViz {
  constructor(canvas, n = 12, omega = 2) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.n = n;
    this.omega = omega;
    this.time = 0;
    this.animate();
  }

  getGroupColor(groupIdx, totalGroups) {
    const brightness = 200 - (groupIdx / totalGroups) * 100;
    return `rgb(${brightness}, ${brightness}, ${brightness})`;
  }

  animate() {
    this.time += 0.01;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.35;

    // Clear
    this.ctx.fillStyle = '#0a0a0a';
    this.ctx.fillRect(0, 0, width, height);

    // Draw circle
    this.ctx.strokeStyle = '#555';
    this.ctx.lineWidth = 1.5;
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    this.ctx.stroke();

    // Calculate groups
    const groups = new Map();
    for (let j = 0; j < this.n; j++) {
      const groupKey = (this.omega * j) % this.n;
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(j);
    }

    const groupArray = Array.from(groups.values());
    const groupColors = groupArray.map((_, i) => this.getGroupColor(i, groupArray.length));

    // Draw roots grouped
    groupArray.forEach((group, groupIdx) => {
      const color = groupColors[groupIdx];

      // Draw connections between grouped points
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const angle1 = (2 * Math.PI * group[i]) / this.n + this.time * 0.2;
          const angle2 = (2 * Math.PI * group[j]) / this.n + this.time * 0.2;
          const x1 = centerX + radius * Math.cos(angle1);
          const y1 = centerY + radius * Math.sin(angle1);
          const x2 = centerX + radius * Math.cos(angle2);
          const y2 = centerY + radius * Math.sin(angle2);

          this.ctx.strokeStyle = color;
          this.ctx.globalAlpha = 0.3;
          this.ctx.lineWidth = 1;
          this.ctx.beginPath();
          this.ctx.moveTo(x1, y1);
          this.ctx.lineTo(x2, y2);
          this.ctx.stroke();
          this.ctx.globalAlpha = 1;
        }
      }

      // Draw points in group
      group.forEach(j => {
        const angle = (2 * Math.PI * j) / this.n + this.time * 0.2;
        const x = centerX + radius * Math.cos(angle);
        const y = centerY + radius * Math.sin(angle);

        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = 0.2;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 10, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.globalAlpha = 1;

        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 4, 0, Math.PI * 2);
        this.ctx.fill();
      });
    });

    requestAnimationFrame(() => this.animate());
  }
}
