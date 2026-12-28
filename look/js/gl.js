/* The thin layer over WebGL 2: context, programs, meshes, render targets, matrices, size and lost context.
 * Nothing here knows about the street or the wolf. See LOOK.md, "The contract". */
(function (root) {
  const LOOK = (root.LOOK = root.LOOK || {});

  // ---- 4x4 matrices, column-major ------------------------------------------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const M = {
    /* shift moves the horizon: 0.2 puts it 0.2 of half the picture below the middle, and upright lines stay upright. */
    persp(fovY, aspect, near, far, shift) {
      const s = 1 / Math.tan(fovY / 2);
      return [s / aspect, 0, 0, 0, 0, s, 0, 0, 0, shift || 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    },
    ortho(l, r, b, t, n, f) { return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]; },
    look(eye, at, up) {
      const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x);
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
    },
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    invert(m) {
      const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      return [a11 * b11 - a12 * b10 + a13 * b09, a02 * b10 - a01 * b11 - a03 * b09, a31 * b05 - a32 * b04 + a33 * b03, a22 * b04 - a21 * b05 - a23 * b03,
        a12 * b08 - a10 * b11 - a13 * b07, a00 * b11 - a02 * b08 + a03 * b07, a32 * b02 - a30 * b05 - a33 * b01, a20 * b05 - a22 * b02 + a23 * b01,
        a10 * b10 - a11 * b08 + a13 * b06, a01 * b08 - a00 * b10 - a03 * b06, a30 * b04 - a31 * b02 + a33 * b00, a21 * b02 - a20 * b04 - a23 * b00,
        a11 * b07 - a10 * b09 - a12 * b06, a00 * b09 - a01 * b07 + a02 * b06, a31 * b01 - a30 * b03 - a32 * b00, a20 * b03 - a21 * b01 + a22 * b00].map((v) => v * det);
    },
  };

  // ---- The context ---------------------------------------------------------
  const HEAD = '#version 300 es\n', PREC = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\n';
  /* Texture units every program shares. Modules use 3 and up. */
  const UNIT = { uShadow: 0, uReflect: 1, uNoise: 2 };

  /* make(canvas, on): on.lost() and on.restored(). After restored every handle is gone: call every init again. */
  function make(canvas, on) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This page needs WebGL 2.');
    let floats = false;
    // some phones offer only the half-float extension, which is all these targets (RGBA16F) need
    const extensions = () => { floats = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); if (!floats) throw new Error('This graphics card cannot draw into half-float pictures.'); };
    extensions();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); on && on.lost && on.lost(); });
    canvas.addEventListener('webglcontextrestored', () => { extensions(); on && on.restored && on.restored(); });

    function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    /* A program. vs and fs without #version and precision. defines: { NAME: value }. Returns { p, u: {uniformName: location}, use() }. */
    function program(name, vs, fs, defines) {
      let d = HEAD + PREC; for (const k in defines || {}) d += '#define ' + k + ' ' + defines[k] + '\n';
      const p = gl.createProgram(), a = compile(gl.VERTEX_SHADER, d + vs), b = compile(gl.FRAGMENT_SHADER, d + fs);
      gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + '\n' + gl.getShaderInfoLog(a) + gl.getShaderInfoLog(b) + gl.getProgramInfoLog(p));
      gl.deleteShader(a); gl.deleteShader(b);
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const at = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, at.name); if (l) u[at.name.replace('[0]', '')] = l; }
      const block = gl.getUniformBlockIndex(p, 'Frame'); if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
      gl.useProgram(p); for (const k in UNIT) if (u[k]) gl.uniform1i(u[k], UNIT[k]);
      return { name, p, u, use() { gl.useProgram(p); return this; } };
    }

    const MOST = 3e7; // corners in one draw call
    /* A mesh. attribs: [{ loc, size, data, type: gl.FLOAT, normalized, divisor, stride, offset, dynamic }], index: Uint16Array|Uint32Array. */
    function mesh(spec) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const buffers = [];
      let count = 0;
      for (const a of spec.attribs) {
        const buf = gl.createBuffer(); buffers.push(buf); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, a.data, a.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        gl.enableVertexAttribArray(a.loc); gl.vertexAttribPointer(a.loc, a.size, a.type || gl.FLOAT, !!a.normalized, a.stride || 0, a.offset || 0);
        if (a.divisor) gl.vertexAttribDivisor(a.loc, a.divisor); else if (!count) count = a.data.length / a.size;
      }
      let type = 0;
      if (spec.index) { const buf = gl.createBuffer(); buffers.push(buf); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, spec.index, gl.STATIC_DRAW); count = spec.index.length; type = spec.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; }
      gl.bindVertexArray(null);
      return {
        count,
        update(i, data) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); },
        draw(instances, mode) {
          gl.bindVertexArray(vao); const m = mode === undefined ? gl.TRIANGLES : mode, n = this.count; // a caller may draw only a first part
          // a count handed over as copies once hung the graphics card: nothing here comes near this many corners
          if (!(n * (instances === undefined ? 1 : instances) <= MOST)) throw new Error('A mesh was to be drawn with ' + n + ' corners x ' + instances + ' copies');
          if (instances === undefined) type ? gl.drawElements(m, n, type, 0) : gl.drawArrays(m, 0, n);
          else type ? gl.drawElementsInstanced(m, n, type, 0, instances) : gl.drawArraysInstanced(m, 0, n, instances);
          gl.bindVertexArray(null);
        },
        free() { gl.deleteVertexArray(vao); for (const b of buffers) gl.deleteBuffer(b); },
      };
    }

    function texture(w, h, internal, o) {
      const t = gl.createTexture(), levels = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, internal, w, h);
      const lin = o.nearest ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : lin); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin);
      const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    }
    /* A render target. o: { color: 'hdr'|'ldr'|null, depth: 'texture'|'buffer'|'shadow'|null, samples, mips }. */
    function target(w, h, o) {
      const fbo = gl.createFramebuffer(), owned = { textures: [], buffers: [] }; let color = null, depth = null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      // no more samples than the card has for this kind of picture (with half floats alone that may be none)
      let samples = Math.min(o.samples || 0, gl.getParameter(gl.MAX_SAMPLES));
      if (samples && o.color) { const has = gl.getInternalformatParameter(gl.RENDERBUFFER, o.color === 'hdr' ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES); samples = Math.min(samples, (has && has[0]) || 0); }
      const rb = (internal, attach) => { const r = gl.createRenderbuffer(); owned.buffers.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, internal, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attach, gl.RENDERBUFFER, r); };
      if (o.color) {
        const internal = o.color === 'hdr' ? gl.RGBA16F : gl.RGBA8;
        if (samples) rb(internal, gl.COLOR_ATTACHMENT0);
        else { color = texture(w, h, internal, o); owned.textures.push(color); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0); }
      }
      if (o.depth) {
        if (o.depth === 'buffer' || samples) rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
        else {
          depth = texture(w, h, gl.DEPTH_COMPONENT24, { nearest: o.depth !== 'shadow' }); owned.textures.push(depth);
          if (o.depth === 'shadow') { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
        }
      }
      if (!o.color) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error('render target ' + w + 'x' + h + ' incomplete: ' + status);
      return {
        fbo, w, h, color, depth, samples,
        bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); },
        resolve(to) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fbo); gl.blitFramebuffer(0, 0, w, h, 0, 0, to.w, to.h, gl.COLOR_BUFFER_BIT | (to.depth ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); },
        free() { gl.deleteFramebuffer(fbo); owned.textures.forEach((t) => gl.deleteTexture(t)); owned.buffers.forEach((r) => gl.deleteRenderbuffer(r)); },
      };
    }
    const bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };

    /* One triangle over the whole target. The vertex half for every full-picture program. */
    const FULL_VS = 'out vec2 vUV; void main() { vUV = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUV * 2. - 1., 0., 1.); }';
    let empty = null; const full = () => { empty = empty || gl.createVertexArray(); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); };

    /* Paint a texture once by a fragment program: `body` declares `out vec4 o;` and reads `in vec2 vUV`. Repeats, with mips. */
    function bake(w, h, body, name) {
      const pr = program(name || 'bake', FULL_VS, body), t = target(w, h, { color: 'ldr', mips: true, repeat: true });
      t.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); pr.use(); full();
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t.color); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(t.fbo); gl.deleteProgram(pr.p);
      return t.color;
    }

    return { gl, canvas, program, mesh, target, texture, bake, bind, full, FULL_VS, forget() { empty = null; } };
  }

  LOOK.gl = { make, M, v: { sub, dot, cross, norm }, UNIT };
})(window);
