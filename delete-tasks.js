const API_KEY = '98edd1dd129fbe87632e87818b0f5856';
const AUTH = 'Basic ' + Buffer.from(API_KEY + ':').toString('base64');

const taskIds = [
  // 'nW6gQ7Vq~iXotAIiJnaZr23v',
  // 'ZwAGbSmP4P8~GyNw4UgP2RB*',
  // 'z2dZchEjfM1mwdvWYbgcFW4h',
  // 'oLCd1HLn3ZVTQ~uaUfUIi0dS',
  // '521tXdm5~ovSL8*xor7wnDDF',
  // 'WSf9wHjzakaJbq8bgpF2dv1j',
  // '1XUoxcUiyBTjkIVkkXlitBH7',
  // 'rhE4LFNGkQJA0wz2wzFhB9WM',
  // 'scS8dUWOXhRoUjHe1Ro7E~qL',
  // 'JIEuLJ~CariVHMXzwOt0AGAS',
  // 'GMSR6dJcE*Wx05Lk~jTAs0Ip',
  // 'jUQrOSrHWOFUISmh0enJT0k0',
  // 'hCY~tGmNyBMYSn~4BRAC66fu',
  // 'sLmMOh~b*Plmoku*e5sb245t',
  // 'a1ihi3u1pCrx9BbYt~G4fSqU',
  // '2xp5AMamrnWTZqWapxCMkYzt',
  // '7FKLA2SYC6uAA06mZFdG8XLy',
  // 'EcYzUa0MjAwV~lj62yip**Tu',
  // 'aThvVCxRBWvrd*khKq55~CpY',
  // '*BsDSPjkK4kufI~Q2UZ3kWVn',
  // 'Idgef*aPfXlPlrpAFpO8GceE',
  // '0N*wTdzE05FABI7cE9h~xWhJ',
  // 't2PHsoxIvCbgBunguPZkdYt4',
  // 'K3QYZ2iN5iGXc4UsCZZjqeHi',
  'rCXZ4RMUakAL0tT8M5qCA2wH',
  'x7Dy8ldinVc7vfHrDviv2g8M',
  'X~NGgJQZcfKEIY4QgIaUxYV2',
];

async function deleteTask(taskId) {
  const res = await fetch(`https://onfleet.com/api/v2/tasks/${taskId}`, {
    method: 'DELETE',
    headers: { Authorization: AUTH },
  });
  if (res.ok || res.status === 404) {
    console.log(`Deleted: ${taskId}`);
  } else {
    const body = await res.text();
    console.error(`Failed ${taskId}: ${res.status} ${body}`);
  }
}

(async () => {
  for (const id of taskIds) {
    await deleteTask(id);
  }
  console.log('Done');
})();
