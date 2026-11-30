/* ═══════════════════════════════════════════════════════════════
   와글링 · QR 생성기 (window.QRGEN)
   · 순수 자바스크립트·SVG — 외부 API·라이브러리·인터넷 없이 동작
   · QRGEN.svg('https://…', '설명') → 바로 넣을 수 있는 <svg> 문자열
   · 오류정정 M 레벨 · 버전 1~10 · 마스크 자동 선택
   · 원본: 와글링 허브(index.html)의 QR 생성기를 그대로 옮겨 왔습니다.
   ═══════════════════════════════════════════════════════════════ */
window.QRGEN = (function(){
  var TOTAL  = [0,26,44,70,100,134,172,196,242,292,346];
  var ECC    = [0,10,16,26,18,24,16,18,22,22,26];
  var BLOCKS = [0,1,1,1,2,2,4,4,4,5,5];
  var ALIGN  = [[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];

  var EXP = new Array(512), LOG = new Array(256);
  (function(){
    var x = 1;
    for(var i = 0; i < 255; i++){ EXP[i] = x; LOG[x] = i; x <<= 1; if(x & 0x100) x ^= 0x11d; }
    for(var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function mul(a, b){ return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  function genPoly(n){
    var g = [1];
    for(var i = 0; i < n; i++){
      var ng = new Array(g.length + 1);
      for(var k = 0; k < ng.length; k++) ng[k] = 0;
      for(var j = 0; j < g.length; j++){
        ng[j] ^= g[j];
        ng[j + 1] ^= mul(g[j], EXP[i]);
      }
      g = ng;
    }
    return g;
  }
  function eccFor(data, n){
    var g = genPoly(n), res = new Array(n);
    for(var i = 0; i < n; i++) res[i] = 0;
    for(var d = 0; d < data.length; d++){
      var factor = data[d] ^ res[0];
      for(var s = 0; s < n - 1; s++) res[s] = res[s + 1];
      res[n - 1] = 0;
      if(factor !== 0) for(var j = 0; j < n; j++) res[j] ^= mul(g[j + 1], factor);
    }
    return res;
  }
  function bitLen(x){ var n = 0; while(x !== 0){ n++; x >>>= 1; } return n; }

  function build(text){
    var bytes = [], u = unescape(encodeURIComponent(text));
    for(var i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i));

    var ver = 0, v;
    for(v = 1; v <= 10; v++){
      var cc = (v <= 9) ? 8 : 16;
      if(4 + cc + bytes.length * 8 <= (TOTAL[v] - ECC[v] * BLOCKS[v]) * 8){ ver = v; break; }
    }
    if(!ver) return null;

    var dataCw = TOTAL[ver] - ECC[ver] * BLOCKS[ver];
    var bits = [];
    function push(val, len){ for(var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(4, 4);
    push(bytes.length, ver <= 9 ? 8 : 16);
    for(var i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var cap = dataCw * 8;
    push(0, Math.min(4, Math.max(0, cap - bits.length)));
    while(bits.length % 8 !== 0) bits.push(0);
    var cws = [];
    for(var i = 0; i < bits.length; i += 8){
      var b = 0;
      for(var j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      cws.push(b);
    }
    var padBytes = [0xEC, 0x11], p = 0;
    while(cws.length < dataCw){ cws.push(padBytes[p % 2]); p++; }

    var nb = BLOCKS[ver], eccN = ECC[ver];
    var shortLen = Math.floor(dataCw / nb), longCount = dataCw % nb;
    var blocks = [], off = 0;
    for(var i = 0; i < nb; i++){
      var len = shortLen + (i >= nb - longCount ? 1 : 0);
      var d = cws.slice(off, off + len); off += len;
      blocks.push({data: d, ecc: eccFor(d, eccN)});
    }
    var out = [], maxLen = shortLen + (longCount ? 1 : 0);
    for(var i = 0; i < maxLen; i++)
      for(var b = 0; b < nb; b++) if(i < blocks[b].data.length) out.push(blocks[b].data[i]);
    for(var i = 0; i < eccN; i++)
      for(var b = 0; b < nb; b++) out.push(blocks[b].ecc[i]);

    var size = ver * 4 + 17;
    var base = [], isFn = [];
    for(var r = 0; r < size; r++){
      base.push(new Array(size).fill(null));
      isFn.push(new Array(size).fill(0));
    }
    function put(r, c, val){
      if(r < 0 || r >= size || c < 0 || c >= size) return;
      base[r][c] = !!val; isFn[r][c] = 1;
    }
    function finder(r0, c0){
      for(var r = -1; r <= 7; r++) for(var c = -1; c <= 7; c++){
        var rr = r0 + r, cc = c0 + c;
        if(rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        var on = (r >= 0 && r <= 6 && c >= 0 && c <= 6) &&
                 (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        put(rr, cc, on);
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);

    var ap = ALIGN[ver], last = ap[ap.length - 1];
    for(var i = 0; i < ap.length; i++) for(var j = 0; j < ap.length; j++){
      var r = ap[i], c = ap[j];
      if((r === 6 && c === 6) || (r === 6 && c === last) || (r === last && c === 6)) continue;
      for(var dr = -2; dr <= 2; dr++) for(var dc = -2; dc <= 2; dc++){
        var on = (Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
        put(r + dr, c + dc, on);
      }
    }
    for(var i = 8; i < size - 8; i++){
      if(base[6][i] === null) put(6, i, i % 2 === 0);
      if(base[i][6] === null) put(i, 6, i % 2 === 0);
    }
    /* 형식정보·검은 모듈 자리 예약 */
    for(var i = 0; i < 9; i++){ if(i === 6) continue; put(8, i, 0); put(i, 8, 0); }
    for(var i = 0; i < 8; i++){ put(8, size - 1 - i, 0); put(size - 1 - i, 8, 0); }
    /* 버전정보(7 이상) */
    if(ver >= 7){
      var d = ver << 12, g = 0x1F25;
      while(bitLen(d) - bitLen(g) >= 0) d ^= g << (bitLen(d) - bitLen(g));
      var vb = (ver << 12) | d;
      for(var i = 0; i < 18; i++){
        var on = ((vb >> i) & 1) === 1;
        put(Math.floor(i / 3), i % 3 + size - 11, on);
        put(i % 3 + size - 11, Math.floor(i / 3), on);
      }
    }

    function maskAt(k, r, c){
      switch(k){
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return (r * c) % 2 + (r * c) % 3 === 0;
        case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
        default: return ((r + c) % 2 + (r * c) % 3) % 2 === 0;
      }
    }
    function withData(k){
      var m = [], r, c;
      for(r = 0; r < size; r++) m.push(base[r].slice());
      var inc = -1, row = size - 1, bitIdx = 7, byteIdx = 0;
      for(var col = size - 1; col > 0; col -= 2){
        if(col === 6) col--;
        for(;;){
          for(var cc = 0; cc < 2; cc++){
            if(m[row][col - cc] === null){
              var dark = false;
              if(byteIdx < out.length) dark = ((out[byteIdx] >>> bitIdx) & 1) === 1;
              if(maskAt(k, row, col - cc)) dark = !dark;
              m[row][col - cc] = dark;
              bitIdx--;
              if(bitIdx < 0){ byteIdx++; bitIdx = 7; }
            }
          }
          row += inc;
          if(row < 0 || row >= size){ row -= inc; inc = -inc; break; }
        }
      }
      return m;
    }
    function writeFormat(m, k){
      var data = (0 << 3) | k;              /* M 레벨 = 00 */
      var d = data << 10, g = 0x537;
      while(bitLen(d) - bitLen(g) >= 0) d ^= g << (bitLen(d) - bitLen(g));
      var fb = ((data << 10) | d) ^ 0x5412;
      for(var i = 0; i < 15; i++){
        var on = ((fb >> i) & 1) === 1;
        if(i < 6) m[i][8] = on;
        else if(i < 8) m[i + 1][8] = on;
        else m[size - 15 + i][8] = on;
        if(i < 8) m[8][size - 1 - i] = on;
        else if(i < 9) m[8][15 - i] = on;
        else m[8][15 - i - 1] = on;
      }
      m[size - 8][8] = true;
    }
    function penalty(m){
      var score = 0, r, c, i;
      for(r = 0; r < size; r++){
        var run = 1;
        for(c = 1; c < size; c++){
          if(m[r][c] === m[r][c - 1]) run++;
          else { if(run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if(run >= 5) score += 3 + (run - 5);
      }
      for(c = 0; c < size; c++){
        var run2 = 1;
        for(r = 1; r < size; r++){
          if(m[r][c] === m[r - 1][c]) run2++;
          else { if(run2 >= 5) score += 3 + (run2 - 5); run2 = 1; }
        }
        if(run2 >= 5) score += 3 + (run2 - 5);
      }
      for(r = 0; r < size - 1; r++) for(c = 0; c < size - 1; c++){
        var v = m[r][c];
        if(v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
      }
      for(r = 0; r < size; r++) for(c = 0; c < size - 6; c++)
        if(m[r][c] && !m[r][c + 1] && m[r][c + 2] && m[r][c + 3] && m[r][c + 4] && !m[r][c + 5] && m[r][c + 6]) score += 40;
      for(c = 0; c < size; c++) for(r = 0; r < size - 6; r++)
        if(m[r][c] && !m[r + 1][c] && m[r + 2][c] && m[r + 3][c] && m[r + 4][c] && !m[r + 5][c] && m[r + 6][c]) score += 40;
      var dark = 0;
      for(r = 0; r < size; r++) for(c = 0; c < size; c++) if(m[r][c]) dark++;
      score += Math.floor(Math.abs(100 * dark / (size * size) - 50) / 5) * 10;
      return score;
    }

    var best = null, bestScore = Infinity, bestMask = 0;
    for(var k = 0; k < 8; k++){
      var m = withData(k);
      writeFormat(m, k);
      var sc = penalty(m);
      if(sc < bestScore){ bestScore = sc; best = m; bestMask = k; }
    }
    return {size: size, version: ver, mask: bestMask, modules: best};
  }

  function svg(text, label){
    var q = build(text);
    if(!q) return '';
    var n = q.size + 8, path = '', r, c;
    for(r = 0; r < q.size; r++){
      var run = 0;
      for(c = 0; c <= q.size; c++){
        if(c < q.size && q.modules[r][c]) run++;
        else if(run){
          path += 'M' + (c - run + 4) + ' ' + (r + 4) + 'h' + run + 'v1h-' + run + 'z';
          run = 0;
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" role="img" aria-label="' + label + '" shape-rendering="crispEdges">'
      + '<rect width="' + n + '" height="' + n + '" fill="#FFFFFF"/>'
      + '<path d="' + path + '" fill="#20180F"/></svg>';
  }

  return {build: build, svg: svg};
})();
