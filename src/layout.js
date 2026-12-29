const hill=(x,z,r,h)=>Math.exp(-(x*x+z*z)/(r*r))*h;
export function height(x,z) {
 return hill(x+14,z-3,7,2.3)+hill(x-2,z+17,8,3.4)+hill(x-17,z,7,1.9)+hill(x-5,z-6,4,1.25)+.27*Math.sin(x*.17)*Math.cos(z*.3);
}
export const spawn=[0,21];
export const jetpad=[3,-5];
export const launchCost=8;
export const jumpCost=4;
// Each triple gives the center of a blue hoop, ordered along the route.
export const skyCourse=[
 [3,12.7,-18],[-3.5,15.2,-31],[-8,18.3,-44],
 [-1,15.8,-58],[7,12.3,-72],[5,16.1,-87]
];
export const flightHeight=20;
export const rings=[[0,17],[0,12],[-4,8],[-10,9],[-16,8],[-19,2],[-16,-4],[-12,-10],[-7,-15],[0,-18],[7,-17],[13,-13],[18,-8],[20,-1],[18,6],[14,12],[9,11],[6,6],[8,0],[0,-102]];
export const obstacles = [
 [-6,20,1.6,'tree'],[6.6,19,1.5,'crystal'],[-10,15,1.5,'spire'],[14,17.4,1.4,'tree'],[-20,12,1.9,'crystal'],
 [-23,-5,1.55,'tree'],[-17,-13.5,1.7,'spire'],[-9.6,-20.4,1.8,'tree'],[0,-23,2,'spire'],[11,-20,1.65,'crystal'],[19,-14,2.1,'tree'],[23,4,1.35,'spire'],[21,11,1.2,'crystal'],
 [-11,1,1.5,'crystal'],[-5,-6,1.25,'spire'],[4,-11,1.7,'tree'],[13,-4,1.4,'crystal'],[11.5,5,1.2,'spire'],[0,2,1.65,'crystal']
].map(([x,z,r,type])=>({x,z,r,type}));
export const enemies=[[-5,11],[-15,3],[-11,-11],[3,-17],[17,-8],[15,9],[5,-2]];
// The ground trail ends at the takeoff site, below the flight path.
export const layout={height,spawn,rings:[...rings.slice(0,-1),jetpad],obstacles};
