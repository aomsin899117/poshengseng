import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({plugins:[react(),VitePWA({registerType:'autoUpdate',includeAssets:['icon.svg'],manifest:{name:'เฮงเซ้ง POS',short_name:'เฮงเซ้ง',description:'ระบบคิดเงินร้านเฮงเซ้ง',theme_color:'#176b52',background_color:'#f5f7f6',display:'standalone',start_url:'/',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]},workbox:{globPatterns:['**/*.{js,css,html,svg,json}']}})]});
