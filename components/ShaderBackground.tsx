"use client";

import { useEffect, useRef } from "react";

export default function ShaderBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return;

    let animationFrameId: number;
    let startTime = Date.now();
    let mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    const syncSize = () => {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    syncSize();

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
          
          float pulse = sin(u_time * 2.5) * 0.1 + 0.9;
          float ring1 = abs(sin(d * 15.0 - u_time * 4.0)) * 0.1;
          float ring2 = abs(sin(d * 25.0 - u_time * 2.0)) * 0.05;
          
          vec2 m = (u_mouse / u_resolution - 0.5) * 2.0;
          m.x *= u_resolution.x / u_resolution.y;
          float distToMouse = length(p - m);
          float glow = 0.05 / (distToMouse + 0.1);
          
          float sphere = smoothstep(0.4 * pulse, 0.38 * pulse, d);
          
          vec3 colorA = vec3(0.42, 0.39, 1.0); // Soft Violet
          vec3 colorB = vec3(0.0, 0.9, 1.0);   // Cyan
          
          vec3 finalColor = mix(colorA, colorB, sin(u_time + d * 5.0) * 0.5 + 0.5);
          finalColor += ring1 * colorB;
          finalColor += ring2 * colorA;
          finalColor += glow * colorB;
          
          float alpha = sphere * 0.8 + (ring1 + ring2) * (1.0 - d);
          alpha = clamp(alpha, 0.0, 1.0);
          
          gl_FragColor = vec4(finalColor * alpha, alpha * 0.6);
      }
    `;

    const cs = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const program = gl.createProgram()!;
    gl.attachShader(program, cs(gl.VERTEX_SHADER, vsSource));
    gl.attachShader(program, cs(gl.FRAGMENT_SHADER, fsSource));
    gl.linkProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, "a_position");
    const uTimeLoc = gl.getUniformLocation(program, "u_time");
    const uResLoc = gl.getUniformLocation(program, "u_resolution");
    const uMouseLoc = gl.getUniformLocation(program, "u_mouse");

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width && rect.height) {
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = 1.0 - (e.clientY - rect.top) / rect.height;
        mouse.x = nx * canvas.width;
        mouse.y = ny * canvas.height;
      }
    };

    window.addEventListener("resize", syncSize);
    window.addEventListener("mousemove", handleMouseMove);

    const render = () => {
      syncSize();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);

      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const time = (Date.now() - startTime) * 0.001;
      if (uTimeLoc) gl.uniform1f(uTimeLoc, time);
      if (uResLoc) gl.uniform2f(uResLoc, canvas.width, canvas.height);
      if (uMouseLoc) gl.uniform2f(uMouseLoc, mouse.x, mouse.y);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", syncSize);
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed top-0 left-0 w-screen h-screen z-0 pointer-events-none opacity-60"
    />
  );
}
