export interface TrackDefinition {
  id: string;
  name: string;
  country: string;
  width: number;
  points: [number, number, number][];
  status: "layout-prototype";
}

export const TRACKS: TrackDefinition[] = [
  { id: "nordschleife", name: "Nordschleife", country: "GERMANY", width: 15, status: "layout-prototype", points: [[0,0,0],[35,0,-80],[105,2,-115],[150,0,-45],[210,8,15],[165,4,95],[80,0,125],[10,3,80],[-65,0,120],[-115,5,55],[-95,0,-20],[-35,2,-65]] },
  { id: "spa", name: "Spa-Francorchamps", country: "BELGIUM", width: 16, status: "layout-prototype", points: [[0,0,0],[60,0,-50],[120,8,-20],[165,0,55],[115,4,115],[35,0,105],[-25,0,55],[-100,7,70],[-130,0,5],[-75,0,-65]] },
  { id: "monza", name: "Monza", country: "ITALY", width: 17, status: "layout-prototype", points: [[0,0,0],[15,0,-115],[95,0,-125],[125,0,-60],[115,0,25],[45,0,100],[-45,0,105],[-115,0,40],[-105,0,-55],[-45,0,-105]] },
  { id: "silverstone", name: "Silverstone", country: "UNITED KINGDOM", width: 16, status: "layout-prototype", points: [[0,0,0],[65,0,-55],[145,2,-40],[170,0,30],[115,0,90],[45,5,115],[-25,0,75],[-110,0,100],[-140,0,20],[-95,0,-70]] },
  { id: "monaco", name: "Monaco", country: "MONACO", width: 13, status: "layout-prototype", points: [[0,0,0],[65,0,-30],[90,0,35],[35,0,85],[-40,0,65],[-80,0,0],[-45,0,-75],[35,0,-95]] },
  { id: "mount-panorama", name: "Mount Panorama", country: "AUSTRALIA", width: 15, status: "layout-prototype", points: [[0,0,0],[65,10,-55],[105,25,5],[65,30,85],[-10,20,105],[-95,5,60],[-115,0,-20],[-50,5,-95]] }
];

export function getTrack(index: number): TrackDefinition {
  return TRACKS[Math.max(0, Math.min(TRACKS.length - 1, index))];
}
