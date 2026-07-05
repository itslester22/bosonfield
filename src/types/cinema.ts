export type ShotType = 'ECU' | 'CU' | 'MCU' | 'MS' | 'MLS' | 'LS' | 'ELS' |
                       'OTS' | 'POV' | 'aerial' | 'low_angle' | 'high_angle' | 'dutch';

export type CameraAngle = 'eye_level' | 'low' | 'high' | 'birds_eye' | 'worms_eye' |
                          'dutch' | 'overhead' | 'ground_level';

export type CameraMovement = 'static' | 'pan_left' | 'pan_right' | 'tilt_up' | 'tilt_down' |
                             'dolly_in' | 'dolly_out' | 'truck_left' | 'truck_right' |
                             'crane_up' | 'crane_down' | 'orbit_cw' | 'orbit_ccw' |
                             'zoom_in' | 'zoom_out' | 'crash_zoom' | 'rack_focus' |
                             'handheld' | 'steadicam' | 'fpv_drone' | 'tracking' | 'whip_pan';

export interface CameraConfig {
  shotType: ShotType | string;
  angle: CameraAngle | string;
  movement: CameraMovement | string;
  movementSpeed: 'slow' | 'medium' | 'fast';
  lens: {
    focalLength: number; // 8-200mm
    aperture: number; // f/1.4 - f/22
    type: string; // anamorphic, spherical, etc.
    brand: string; // Cooke, Zeiss, etc.
  };
  sensor: string; // Full Frame, Super 35, etc.
}

export interface LightingConfig {
  setup: string; // Rembrandt, butterfly, etc.
  temperature: number | null; // Kelvin: 2700-6500 or null
  mood: string;
  keyLight: string;
  fillLight: string;
  atmosphere: string[]; // volumetric, god rays, etc.
  colorGrade: string;
}
