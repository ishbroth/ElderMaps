// Prints the measured floor outline of every room of a style and how far it is from the plain square diamond:  node _tools/floor-table.cjs khajiit bosmer orcish
const fs = require('fs');
const lines = fs.readFileSync('src/lib/houseFloors.ts', 'utf8').split('\n');
for (const st of process.argv.slice(2)) {
  console.log('==', st);
  for (const l of lines) {
    const t = l.trim();
    if (!t.startsWith('"' + st + '/')) continue;
    const name = t.slice(t.indexOf('/') + 1, t.indexOf('"', 2));
    const nums = t.slice(t.indexOf('[') + 1, t.indexOf(']')).split(',').map(Number);
    const bx = nums[0] + nums[4] - nums[6], by = nums[1] + nums[5] - nums[7];
    const dev = Math.abs(nums[0] - 112) + Math.abs(nums[4] - 912) + Math.abs(nums[7] - 760) + Math.abs(by - 360) + Math.abs(nums[1] - 560) + Math.abs(nums[5] - 560);
    console.log(name.padEnd(14), 'L', nums[0], nums[1], 'R', nums[4], nums[5], 'F', nums[6], nums[7], '| back', bx, by, '| dev', dev);
  }
}
