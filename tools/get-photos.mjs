// Downloads the large gallery versions (about 1600 px wide) into photos/full/.
// Run from the project folder:  node tools/get-photos.mjs   then set hd: true in config.js
import { mkdir, writeFile } from 'node:fs/promises';
const BASE = 'https://images.pixieset.com/935476521/';
const LIST = [
  ['00', '90d448093321f5440a9a0c3fcc0f4e5e-xxlarge.jpeg'],
  ['01', 'd870885f89db5d93e623496503d6085d-xxlarge.jpeg'],
  ['03', '478498972db21e4c922fa04a8ec42e9c-xxlarge.jpeg'],
  ['05', 'a9dc1d6c943e24c95c9c4fb8702ecbf7-xxlarge.jpeg'],
  ['06', '25da2953a8ae026a76975e182a39eb04-xxlarge.jpeg'],
  ['07', 'a1accbfe5a58735f5ebc6d6f5fc8b232-xxlarge.jpeg'],
  ['09', '9c1364ea3b81c28a3d382c605e439279-xxlarge.jpeg'],
  ['10', '427e8142ba18eb7a346dfa7f8bc39918-xxlarge.jpeg'],
  ['11', '59859f59dd13d48aac34db595800ed13-xxlarge.jpeg'],
  ['12', '526125b9ff3a6c42d9af95f89bd0a307-xxlarge.jpeg'],
  ['13', 'b9bc1a35fb368579690be2dfd321d67c-xxlarge.jpeg'],
  ['14', '412f88c42ba9f964e85e7da57176bb2e-xxlarge.jpg'],
  ['15', 'c77219596852b14aad65a379ef5dbff5-xxlarge.jpg'],
  ['17', 'a1fabecfeddf34443ed1ca2158172abb-xxlarge.jpeg'],
  ['18', '5bdc1ebc125e34202dcbdd3d68332d92-xxlarge.jpeg'],
  ['19', 'b2655ccf12348cd160f37b4be2c6b3ec-xxlarge.jpeg'],
  ['20', '48cedb94d6a068403a3c8566f3639caf-xxlarge.jpeg'],
  ['21', '65a8634ad5a8fd4c8e421e427547ac98-xxlarge.jpeg'],
  ['22', 'efcf3578b2c10482f7e176dfe717775c-xxlarge.jpeg'],
  ['23', 'bcdbb98593a8b2adc811facf6bb5dd18-xxlarge.jpeg'],
  ['24', 'f645f1b1cc23d33959fccdacabde08d0-xxlarge.jpeg'],
  ['25', 'c24418a79f566cd12dc215055b43d6eb-xxlarge.jpeg'],
  ['26', 'e74eda6dd51ac6779028edcf2c5e70bd-xxlarge.jpeg'],
  ['27', 'c76d90757679cee1c8c1442bb7a976f7-xxlarge.jpeg'],
  ['30', '3eac0dc66edc5a4da0e3532beecbd002-xxlarge.jpeg'],
  ['31', '724f31e1a25389303af1e1cd8f170c10-xxlarge.jpeg'],
  ['33', '31b870afe849883d58412824f8d0b524-xxlarge.jpeg'],
  ['34', '618df84229a3414e207c911da8e5b5b5-xxlarge.jpeg'],
  ['35', '8e0529e540667af69c236e16e30f5859-xxlarge.jpeg'],
  ['36', '5199a31e928f81123694cd4a06d17eab-xxlarge.jpeg'],
  ['37', '7d16859f3d61fd81c83edd2f0843f945-xxlarge.jpeg'],
  ['38', 'f4bfd1e081b406ca3e0e649aca9693fb-xxlarge.jpeg'],
  ['41', 'a56a6181f626d754559cd966d0c593c6-xxlarge.jpeg'],
  ['44', '26dc77093eb69dfc575757ae239587ee-xxlarge.jpeg'],
  ['45', '1803b210654fada9019c4b760c14ec2c-xxlarge.jpeg'],
  ['47', 'de44e9e90254856b4ada96971ee0d286-xxlarge.jpeg'],
  ['48', '5ec2896f64e8e629110f017180e0b7ca-xxlarge.jpeg'],
  ['49', '008b7e74cdbc077bb95f9fe1acfd7889-xxlarge.jpeg'],
  ['51', '1b637a7c5739e0d7f9aa41438edff063-xxlarge.jpeg'],
  ['52', '9469a28e3d62f33868d4216f8021057e-xxlarge.jpeg'],
  ['53', '32a4ea7db07b885cf18e80694d2dc5bc-xxlarge.jpeg'],
  ['54', '3f323aacaf2c1a0fac18489c87111a71-xxlarge.jpeg'],
  ['56', '59b7e1466a81d49ece9105c88c8e732e-xxlarge.jpeg'],
  ['57', 'ff63e7161d3e53e257285e7438557328-xxlarge.jpeg'],
];
await mkdir('photos/full', { recursive: true });
let ok = 0;
for (const [id, file] of LIST) {
  try {
    const r = await fetch(BASE + file);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    await writeFile(`photos/full/${id}.jpg`, Buffer.from(await r.arrayBuffer()));
    ok++;
  } catch (e) { console.log('Failed', id, e.message); }
}
console.log(`${ok} of ${LIST.length} photos saved in photos/full/`);
