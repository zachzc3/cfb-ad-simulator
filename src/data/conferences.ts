export interface ConferenceOpponent {
  name: string;
  mascot: string;
  baseRating: number;
  rivalry?: boolean;
}

export const CONF_OPPONENTS: Record<string, ConferenceOpponent[]> = {
  'pac-horizon': [
    { name: 'Willamette State', mascot: 'Loggers', baseRating: 70, rivalry: true },
    { name: 'Sierra Valley', mascot: 'Condors', baseRating: 66 },
    { name: 'Puget Sound Tech', mascot: 'Mariners', baseRating: 72 },
    { name: 'Desert Mesa', mascot: 'Scorpions', baseRating: 63 },
    { name: 'Columbia Basin', mascot: 'Rapids', baseRating: 68 },
    { name: 'Palouse State', mascot: 'Falcons', baseRating: 74 },
    { name: 'Red Rock U', mascot: 'Canyons', baseRating: 61 },
    { name: 'Bayshore State', mascot: 'Pelicans', baseRating: 65 },
  ],
  'great-lakes': [
    { name: 'Wolverine State', mascot: 'Badgers', baseRating: 89, rivalry: true },
    { name: 'Allegheny U', mascot: 'Ironmen', baseRating: 84 },
    { name: 'Prairie Tech', mascot: 'Cornhuskers', baseRating: 78 },
    { name: 'Northstar State', mascot: 'Lakers', baseRating: 81 },
    { name: 'Heartland State', mascot: 'Stallions', baseRating: 76 },
    { name: 'Erie Valley', mascot: 'Sentinels', baseRating: 74 },
    { name: 'Keystone A&M', mascot: 'Nittany', baseRating: 86 },
    { name: 'Lakefront U', mascot: 'Wildcats', baseRating: 79 },
  ],
  'southern-crown': [
    { name: 'Delta State', mascot: 'Gators', baseRating: 83, rivalry: true },
    { name: 'Peachtree U', mascot: 'Bulldogs', baseRating: 88 },
    { name: 'Cypress A&M', mascot: 'Tigers', baseRating: 85 },
    { name: 'Bluegrass State', mascot: 'Thoroughbreds', baseRating: 75 },
    { name: 'Riverbend U', mascot: 'Commodores', baseRating: 72 },
    { name: 'Piedmont Tech', mascot: 'Rebels', baseRating: 80 },
    { name: 'Lowcountry State', mascot: 'Gamecocks', baseRating: 77 },
    { name: 'Smoky Mountain', mascot: 'Vols', baseRating: 84 },
  ],
  'frontier-west': [
    { name: 'Bighorn State', mascot: 'Rams', baseRating: 58, rivalry: true },
    { name: 'Timberline U', mascot: 'Elk', baseRating: 53 },
    { name: 'Badlands Tech', mascot: 'Outlaws', baseRating: 49 },
    { name: 'Wasatch State', mascot: 'Pioneers', baseRating: 62 },
    { name: 'Cimarron A&M', mascot: 'Mustangs', baseRating: 56 },
    { name: 'Glacier Valley', mascot: 'Grizzlies', baseRating: 54 },
    { name: 'High Desert', mascot: 'Coyotes', baseRating: 50 },
    { name: 'Silver Spur', mascot: 'Broncos', baseRating: 60 },
  ],
};
