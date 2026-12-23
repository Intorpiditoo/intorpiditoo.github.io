// Zoo API rebuilt in HTML: real routes with the answers they give, plus the release pipeline.

const ROUTES = [
  ['/api/animals/1', { id: 1, name: 'Leo', species: 'Leone', age: 5, weightKg: 190.5, enclosureId: 1, isAdult: true }],
  ['/api/animals/1/razione', { animale: 'Leo', specie: 'Leone', razione: { tipo: 'carne', kg: 10 } }],
  ['/health', { status: 'ok', env: 'production' }],
];
const PIPELINE = ['Build', 'Push', 'Deploy', 'Health check'];
const STEP_TIME = 650; // ms

const paint = (json) =>
  JSON.stringify(json, null, 2).replace(
    /("[^"]*")(:?)|\b(true|false|\d+(?:\.\d+)?)\b/g,
    (_, string, colon, value) =>
      string ? (colon ? `<i>${string}</i>:` : `<b>${string}</b>`) : `<em>${value}</em>`,
  );

export function apiCard(root) {
  root.innerHTML = `
    <div class="api">
      <div class="api__routes">
        ${ROUTES.map(([path]) => `<button type="button" data-route="${path}" aria-pressed="false"><b>GET</b> ${path}</button>`).join('')}
      </div>
      <div class="api__answer" role="status"><span class="api__status">200 OK</span><pre></pre></div>
      <div class="api__pipeline">
        <ol>${PIPELINE.map((name) => `<li class="is-done">${name}</li>`).join('')}</ol>
        <button type="button" data-push>git push</button>
      </div>
    </div>`;

  const answer = root.querySelector('pre');
  const steps = [...root.querySelectorAll('li')];
  let timer;

  const call = (path) => {
    answer.innerHTML = paint(ROUTES.find(([route]) => route === path)[1]);
    for (const button of root.querySelectorAll('[data-route]'))
      button.setAttribute('aria-pressed', String(button.dataset.route === path));
  };

  // One step at a time. The last one is a real check: it calls /health.
  const runStep = (current) => {
    steps.forEach((step, i) => {
      step.classList.toggle('is-done', i < current);
      step.classList.toggle('is-running', i === current);
    });
    if (current === steps.length) return call('/health');
    timer = setTimeout(runStep, STEP_TIME, current + 1);
  };

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.route) return call(button.dataset.route);
    clearTimeout(timer);
    runStep(0);
  });

  call(ROUTES[0][0]);
}
