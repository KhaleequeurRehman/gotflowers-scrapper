const API_KEY = '98edd1dd129fbe87632e87818b0f5856';
const AUTH = 'Basic ' + Buffer.from(API_KEY + ':').toString('base64');
const BASE = 'https://onfleet.com/api/v2';

// from = Jan 1 2026 00:00:00 UTC in milliseconds — covers all tasks created this year
const FROM = new Date('2026-01-01').getTime();

async function fetchAllTaskIds() {
  const ids = [];
  let lastId = null;

  while (true) {
    const url = BASE + '/tasks/all?from=' + FROM + '&state=0,1,2' + (lastId ? '&lastId=' + lastId : '');
    const res = await fetch(url, { headers: { Authorization: AUTH } });
    const data = await res.json();

    if (!data.tasks || data.tasks.length === 0) break;

    for (const task of data.tasks) ids.push(task.id);
    console.log('Fetched ' + ids.length + ' tasks so far...');

    if (!data.lastId) break;
    lastId = data.lastId;
  }

  return ids;
}

async function deleteTask(taskId) {
  const res = await fetch(BASE + '/tasks/' + taskId, {
    method: 'DELETE',
    headers: { Authorization: AUTH },
  });
  if (res.ok || res.status === 404) {
    console.log('Deleted: ' + taskId);
  } else {
    const body = await res.text();
    console.error('Failed ' + taskId + ': ' + res.status + ' ' + body);
  }
}

(async () => {
  console.log('Fetching all tasks...');
  const ids = await fetchAllTaskIds();
  console.log('Total tasks to delete: ' + ids.length);

  let deleted = 0;
  let failed = 0;

  for (const id of ids) {
    const res = await fetch(BASE + '/tasks/' + id, {
      method: 'DELETE',
      headers: { Authorization: AUTH },
    });
    if (res.ok || res.status === 404) {
      console.log('Deleted: ' + id);
      deleted++;
    } else {
      const body = await res.text();
      console.error('Failed ' + id + ': ' + res.status + ' ' + body);
      failed++;
    }
  }

  console.log('\nSummary: ' + deleted + ' deleted, ' + failed + ' failed out of ' + ids.length + ' total');
})();
