export interface VehicleDefinition {
  id: string;
  name: string;
  paint: number;
  wheelbase: number;
  maxSpeed: number;
  acceleration: number;
  steeringAngle: number;
  profile: string;
  assetPath?: string;
  modelStatus: "placeholder";
}

export const VEHICLES: VehicleDefinition[] = [
  { id: "ferrari-308-gts", name: "Ferrari 308 GTS", paint: 0xb51e27, wheelbase: 2.34, maxSpeed: 72, acceleration: 7.2, steeringAngle: 0.48, profile: "CLASSIC SPORTS CAR · REFERENCE MODEL PENDING", modelStatus: "placeholder" },
  { id: "bmw-coupe", name: "BMW Coupé (reference)", paint: 0xd9dfe1, wheelbase: 2.76, maxSpeed: 82, acceleration: 8.4, steeringAngle: 0.46, profile: "MODIFIED SPORTS COUPÉ · EXACT MODEL TO VERIFY", modelStatus: "placeholder" },
  { id: "articulated-bus", name: "Mercedes Gelenkbus", paint: 0xe8e8e8, wheelbase: 5.2, maxSpeed: 30, acceleration: 2.2, steeringAngle: 0.3, profile: "ARTICULATED BUS · REFERENCE MODEL PENDING", modelStatus: "placeholder" },
  { id: "apollo-ie", name: "Apollo Intensa Emozione", paint: 0x7d858b, wheelbase: 2.7, maxSpeed: 95, acceleration: 10.5, steeringAngle: 0.43, profile: "V12 HYPERCAR · REFERENCE MODEL PENDING", modelStatus: "placeholder" },
  { id: "mercedes-avtr", name: "Mercedes-Benz Vision AVTR", paint: 0x536d78, wheelbase: 3.0, maxSpeed: 60, acceleration: 6.0, steeringAngle: 0.4, profile: "CONCEPT VEHICLE · REFERENCE MODEL PENDING", modelStatus: "placeholder" }
];

export function getVehicle(index: number): VehicleDefinition {
  return VEHICLES[Math.max(0, Math.min(VEHICLES.length - 1, index))];
}
