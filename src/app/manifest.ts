import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
 return {name:'CC Art Works',short_name:'CC Art Works',description:'Handmade paintings and personalized gifts',start_url:'/',scope:'/',display:'standalone',background_color:'#F5EFE5',theme_color:'#793F3B',icons:[{src:'/favicon.ico',sizes:'any',type:'image/x-icon'}]};
}
