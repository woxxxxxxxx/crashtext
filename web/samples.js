const plane = '<svg width="31" height="31" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="m3 9 3 1 3 4 6-1-4-11 3 1 7 10 6 1q6 2 0 4l-6 1-7 10-3 1 4-11-6-1-3 4-3 1 1-7z"/></svg>';
const commonCSS = `
  *{box-sizing:border-box}
  body{margin:0;padding:14px;background:transparent;color:#171918;font:15px/1.35 "DM Sans",Arial,sans-serif}
  article{position:relative;margin:0 auto;max-width:460px;border-radius:16px;background:white;box-shadow:0 1px 2px #161c2016,0 8px 14px -7px #19221e29}
  h2,h3,p,figure{margin:0}svg{display:block;flex-shrink:0}
  .row{display:flex;justify-content:space-between;align-items:center;gap:12px}
  .muted{color:#69706e;font-weight:500;font-size:13px}
  .caption{font:600 10px/1.6 'DM Sans',Arial,sans-serif;text-transform:uppercase;color:#747877;letter-spacing:1.1px;margin-bottom:3px;display:block}
  strong{font-weight:750}
`;

const examples = {
  ticket: {
    scenario: 'name',
    html: `<style>${commonCSS}
      .pass { background:#fff; color:#171a30; }
      header { overflow:hidden; color:white; background:#3247db; border-radius:16px 16px 0 0; padding:16px 20px 19px; position:relative }
      header:before { content:''; position:absolute; inset:0; background:repeating-radial-gradient(ellipse 140% 95% at 116% 113%,transparent 0 11px,#fff1 12px 13px); mask-image:linear-gradient(105deg,transparent 37%,#000) }
      header>* { position:relative }
      .brand { display:flex; align-items:center;gap:7px; font:700 18px/1 'Space Grotesk',Arial; letter-spacing:-.6px }
      .flight { font:600 12px 'DM Sans',Arial; letter-spacing:.5px }
      .route{margin-top:20px;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px}
      .code { font:700 clamp(32px,11.5vw,46px)/1 'Space Grotesk',Arial;letter-spacing:-2px }
      .track{position:relative;display:flex;align-items:center;justify-content:center; gap:6px}
      .track:before,.track:after{content:'';border-bottom:1.5px dashed #ffffff95;flex:1}
      .track svg{transform:rotate(-9deg);width:26px}
      .city{font-size:12px;color:#f7f8ff;margin-top:3px;font-weight:500}
      section { margin:18px 20px 0;align-items:flex-start!important;gap:18px!important }
      .who { min-width:0;flex:1 }
      .passenger { display:block; font-size:17px;line-height:23px;letter-spacing:-.45px;white-space:nowrap;overflow:hidden;height:23px }
      .seat{flex:0 0 44px;text-align:right}
      .seat b{display:inline-block;font:700 17px/23px 'Space Grotesk',Arial;color:#2b40c6}
      .details { margin:18px 20px 15px; font-size:14px; line-height:1.3 }
      .details>div:last-child{text-align:right}
      .tear{position:relative;padding:16px 20px 17px;border-top:1.5px dashed #d2d4dd;margin:0 3px}
      .bars {height:36px; background:repeating-linear-gradient(90deg,#19203a 0 2px,transparent 2px 4px,#19203a 4px 5px, transparent 5px 7px,#19203a 7px 11px,transparent 11px 13px,#19203a 13px 14px,transparent 14px 17px,#19203a 17px 20px,transparent 20px 21px,#19203a 21px 22px,transparent 22px 24px,#19203a 24px 26px,transparent 26px 30px,#19203a 30px 31px,transparent 31px 32px,#19203a 32px 36px,transparent 36px 38px,#19203a 38px 39px,transparent 39px 42px) }
      @media(max-width:310px){section,.details{margin-inline:15px}.route{gap:8px}}
    </style>
    <article class="pass">
      <header>
        <div class="row"><div class="brand"><svg viewBox="0 0 26 24" width="25" height="24" fill="currentColor"><path d="M1 5h23l-3.5 4H7zm4 6h14l-4 4h-5zm5 6h4l-2 3z"/></svg>Orbit Air</div><span class="flight">OA 218</span></div>
        <div class="route"><span class="code">SFO</span><div class="track">${plane}</div><span class="code">NRT</span></div>
        <div class="row city"><span>San Francisco</span><span>Tokyo</span></div>
      </header>
      <section class="row">
        <div class="who"><span class="caption">Passenger</span><strong class="passenger" data-crashtext>Alex Morgan</strong></div>
        <div class="seat"><span class="caption">Seat</span><b>4A</b></div>
      </section>
      <div class="row details"><div><span class="caption">Date</span><strong>28 May</strong></div><div><span class="caption">Boarding</span><strong>09:35</strong></div><div><span class="caption">Gate</span><strong>G12</strong></div></div>
      <div class="tear"><div class="bars"></div></div>
    </article>`
  },
  checkout: {
    scenario: 'german',
    html: `<style>${commonCSS}
      article{padding:20px;color:#17372d}
      .shop{font:700 20px 'Space Grotesk',Arial;letter-spacing:-.7px}
      .item{margin:20px 0 18px;display:flex;gap:14px;align-items:center}
      .item svg{background:#fce1cb;border-radius:12px}
      .item strong{letter-spacing:-.5px;font-size:17px}
      .totals{border-top:1px solid #e2e8e7;padding:14px 0}
      .totals>div+div{margin-top:8px}
      .pay{padding:13px 14px;border-radius:12px;background:#163b2f;color:#fff}
      .pay svg{margin-inline:4px}
      .payment{flex:1;font-size:16px;line-height:22px;overflow:hidden;text-align:center;white-space:nowrap;height:22px}
      small{display:block;text-align:center;margin-top:12px;font-size:12px;color:#69706e}
    </style>
    <article><div class="row"><span class="shop">Field Supply</span><span class="muted">1 item</span></div>
    <div class="item"><svg width="85" height="86" viewBox="0 0 100 100" fill="none">
      <defs><linearGradient id="cup" x2="0" y2="1"><stop stop-color="#ffae70"/><stop offset="1" stop-color="#cf4c19"/></linearGradient></defs>
      <ellipse cx="51" cy="83" rx="34" ry="5" fill="#a8441a" opacity=".21"/>
      <g transform="rotate(-13,50,50)">
      <path d="M22 58C10 2 90 2 78 58" stroke="#783316" stroke-width="10" stroke-linecap="round"/>
      <path d="M22 53C10 -1 90 -1 78 53" stroke="#ed722d" stroke-width="9" stroke-linecap="round"/>
      <path d="M22 53C10 -1 90 -1 78 53" stroke="#ffab61" stroke-width="4" stroke-linecap="round"/>
      <g fill="#562d20"><rect x="29" y="43" width="14" height="39" rx="7"/><rect x="57" y="43" width="14" height="39" rx="7"/></g>
      <g fill="url(#cup)" stroke="#bb4f20"><rect x="16" y="44" width="18" height="36" rx="9"/><rect x="66" y="44" width="18" height="36" rx="9"/></g>
      <path d="M20 57v10m50-9v10" stroke="#fdb079" stroke-width="3" stroke-linecap="round"/></g>
    </svg><div><strong>Aero Headset</strong><p class="muted">Tangerine · One size</p></div></div>
    <div class="totals"><div class="row muted"><span>Shipping</span><span>Free</span></div><div class="row"><strong>Total</strong><strong>$168.00</strong></div></div>
    <div class="pay row"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M8 10V7a4 4 0 118 0v3"/></svg><strong data-crashtext class="payment">Update payment</strong><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18m-7-7 7 7-7 7"/></svg></div>
    <small>Taxes included</small></article>`
  },
  file: {
    scenario: 'email',
    html: `<style>${commonCSS}
      article {padding:12px;color:#2e2144}
      .cover{border-radius:10px;position:relative;overflow:hidden;background:#ede5ff;color:#432464;padding:20px;height:158px}
      .cover span { font:700 12px 'DM Sans',Arial;text-transform:uppercase;letter-spacing:1px }
      h2{font:700 30px/1 'Space Grotesk',Arial;letter-spacing:-1.4px;position:relative;margin-top:32px}
      .cover svg{position:absolute;right:-13px;bottom:-12px}
      .title{margin:14px 6px 17px}
      .person{padding:16px 4px 5px;border-top:1px solid #e8e5ec;display:flex;align-items:center;gap:10px}
      .face{border-radius:50%;background:#412760;color:#fff;flex:none;width:38px;line-height:38px;text-align:center;font-weight:700}
      .info {flex:1}
      .owner{font-size:15px;display:block}
      .more{font-weight:bold;color:#635471}
    </style>
    <article><div class="cover"><span>Edition 04</span>
    <svg width="152" height="160" viewBox="0 0 152 160" fill="none"><g transform="translate(87 90)" stroke="#6f41cd" stroke-width="3">${Array.from({length:24},(_,i)=>'<ellipse rx="32" ry="85" transform="rotate('+(i*7.5)+')"/>').join('')}</g><circle cx="87" cy="90" r="26" fill="#d4fa75"/></svg>
    <h2>Studio<br>Journal</h2></div>
    <div class="row title"><div><strong>Studio Journal.pdf</strong><div class="muted">PDF · 7.2 MB</div></div><span class="more">•••</span></div>
    <div class="person"><div class="face">LS</div><div class="info"><span class="muted">Shared by</span><strong data-crashtext class="owner">lena@example.com</strong></div></div></article>`
  },
  payout: {
    scenario:'money',
    html: `<style>${commonCSS}
      article{padding:22px;background:#192e29;color:white}
      .top{color:#c6d6cc;font-weight:600}
      .top b{background:#dcf975;color:#173529;padding:4px 10px;font-size:12px;border-radius:20px}
      .balance{font:700 34px/1.3 'Space Grotesk',Arial;letter-spacing:-1.25px;margin:15px 0 5px;white-space:nowrap}
      .change{color:#dbf879;font-size:13px}
      .plot{width:100%;height:115px;margin:18px 0 10px}
      footer{font-size:12px;color:#cad8ce}
    </style>
    <article><div class="row top">Net payout <b>Monthly</b></div><h2 data-crashtext class="balance">$12,460.00</h2><span class="change">↗ 12.4% this month</span>
    <svg class="plot" preserveAspectRatio="none" viewBox="0 0 288 116" fill="none"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#dbf879" stop-opacity=".25"/><stop offset="1" stop-color="#dbf879" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 10h288M0 58h288M0 106h288" stroke="#d0eae3" stroke-opacity=".2" stroke-dasharray="3 4"/>
    <path d="M0 90 16 83 32 95 48 71 64 76 80 53 96 68 112 57 128 72 144 50 160 35 176 55 192 45 208 22 224 30 240 16 256 26 272 14 288 10v106H0Z" fill="url(#fill)"/>
    <path d="M0 90 16 83 32 95 48 71 64 76 80 53 96 68 112 57 128 72 144 50 160 35 176 55 192 45 208 22 224 30 240 16 256 26 272 14 288 10" stroke="#d6f775" stroke-width="3.5" stroke-linejoin="round"/></svg>
    <footer class="row"><span>Jan</span><span>Apr</span><span>Jul</span><span>Oct</span><span>Dec</span></footer></article>`
  }
};
