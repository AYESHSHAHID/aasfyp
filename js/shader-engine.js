/**
 * AAS Shader Engine - WebGL Shader ANIMATION_28 Integration
 * Renders glowing ambient orb, pulsing rings, and mouse/voice interaction simulation.
 */
class ShaderEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
    if (!this.gl) {
      console.warn('WebGL not supported on this browser.');
      return;
    }

    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.startTime = Date.now();

    this.init();
    this.bindEvents();
    this.animate();
  }

  init() {
    const gl = this.gl;
    this.syncSize();

    const vsSource = `
      attribute vec2 a_position;
      varying vec2 v_texCoord;
      void main() {
        v_texCoord = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      varying vec2 v_texCoord;
      uniform float u_time;
      uniform vec2 u_resolution;
      uniform vec2 u_mouse;

      void main() {
          vec2 uv = v_texCoord;
          vec2 p = (uv - 0.5) * 2.0;
          p.x *= u_resolution.x / u_resolution.y;

          float d = length(p);
          
          // Core pulse
          float pulse = sin(u_time * 2.5) * 0.1 + 0.9;
          
          // Waveform rings
          float ring1 = abs(sin(d * 15.0 - u_time * 4.0)) * 0.1;
          float ring2 = abs(sin(d * 25.0 - u_time * 2.0)) * 0.05;
          
          // Voice interaction simulation
          vec2 m = (u_mouse / u_resolution - 0.5) * 2.0;
          m.x *= u_resolution.x / u_resolution.y;
          float distToMouse = length(p - m);
          float glow = 0.05 / (distToMouse + 0.1);
          
          // Sphere mask
          float sphere = smoothstep(0.4 * pulse, 0.38 * pulse, d);
          
          // Color palette (AAS Violet #6C63FF and Cyan #00E5FF)
          vec3 colorA = vec3(0.42, 0.39, 1.0); // Soft Violet
          vec3 colorB = vec3(0.0, 0.9, 1.0);   // Cyan
          
          // Mixing colors based on rings and time
          vec3 finalColor = mix(colorA, colorB, sin(u_time + d * 5.0) * 0.5 + 0.5);
          finalColor += ring1 * colorB;
          finalColor += ring2 * colorA;
          finalColor += glow * colorB;
          
          // Transparency and glow
          float alpha = sphere * 0.8 + (ring1 + ring2) * (1.0 - d);
          alpha = clamp(alpha, 0.0, 1.0);
          
          gl_FragColor = vec4(finalColor * alpha, alpha);
      }
    `;

    const cs = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(s));
      }
      return s;
    };

    this.program = gl.createProgram();
    gl.attachShader(this.program, cs(gl.VERTEX_SHADER, vsSource));
    gl.attachShader(this.program, cs(gl.FRAGMENT_SHADER, fsSource));
    gl.linkProgram(this.program);

    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

    this.posLoc = gl.getAttribLocation(this.program, 'a_position');
    this.uTimeLoc = gl.getUniformLocation(this.program, 'u_time');
    this.uResLoc = gl.getUniformLocation(this.program, 'u_resolution');
    this.uMouseLoc = gl.getUniformLocation(this.program, 'u_mouse');
  }

  syncSize() {
    if (!this.canvas) return;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => this.syncSize());
    window.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width && rect.height) {
        const nx = (event.clientX - rect.left) / rect.width;
        const ny = 1.0 - (event.clientY - rect.top) / rect.height;
        this.mouse.x = nx * this.canvas.width;
        this.mouse.y = ny * this.canvas.height;
      }
    });
  }

  animate() {
    if (!this.gl || !this.program) return;
    const gl = this.gl;
    this.syncSize();

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(this.posLoc);
    gl.vertexAttribPointer(this.posLoc, 2, gl.FLOAT, false, 0, 0);

    const time = (Date.now() - this.startTime) * 0.001;
    if (this.uTimeLoc) gl.uniform1f(this.uTimeLoc, time);
    if (this.uResLoc) gl.uniform2f(this.uResLoc, this.canvas.width, this.canvas.height);
    if (this.uMouseLoc) gl.uniform2f(this.uMouseLoc, this.mouse.x, this.mouse.y);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    requestAnimationFrame(() => this.animate());
  }
}

window.ShaderEngine = ShaderEngine;
