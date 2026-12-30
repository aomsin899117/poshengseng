import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
// หน้าลูกค้าต้องไม่ติดตั้งเป็นแอป POS
const shopWithoutPwa={name:'shop-without-pwa',enforce:'post',transformIndexHtml:{order:'post',handler:(html,ctx)=>ctx.filename.endsWith('order.html')?html.replace(/<link rel="manifest"[^>]*>/g,'').replace(/<script[^>]*registerSW[^>]*><\/script>/g,''):html}};
export default defineConfig({build:{rollupOptions:{input:{main:'index.html',order:'order.html'}}},plugins:[react(),VitePWA({registerType:'autoUpdate',includeAssets:['icon.svg'],manifest:{name:'เฮงเส็ง POS',short_name:'เฮงเส็ง',description:'ระบบคิดเงินร้านเฮงเส็ง',theme_color:'#176b52',background_color:'#f5f7f6',display:'standalone',start_url:'/',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]},workbox:{globPatterns:['**/*.{js,css,html,svg,json}'],globIgnores:['**/order*'],navigateFallbackDenylist:[/^\/order/],runtimeCaching:[{urlPattern:/\/storage\/v1\/object\/public\/product-images\//,handler:'CacheFirst',options:{cacheName:'product-images',expiration:{maxEntries:500},cacheableResponse:{statuses:[0,200]}}}]}}),shopWithoutPwa]});
