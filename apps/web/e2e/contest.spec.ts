import { call, expect, person, test, uz, watchConsole } from './helpers';

test('a captain creates a team, a student joins with the code, then both leave', async ({ browser }) => {
  test.setTimeout(60_000);
  const team = '/contests/sample-video?tab=team';
  const [captain, member] = await Promise.all([person(browser, 'student03'), person(browser, 'student04')]);
  const problems = watchConsole(captain);
  await captain.goto(team);
  await captain.getByLabel(uz.contest.teamName).fill(`Sinov ${Date.now().toString(36).replace(/\d/g, 'x')}`);
  await captain.getByRole('button', { name: uz.contest.create }).click();
  const code = (await captain.getByText(/^\d{6}$/).textContent())!;
  await member.goto(team);
  await member.getByLabel(uz.contest.code).fill(code);
  await member.getByRole('button', { name: uz.contest.join, exact: true }).click();
  await expect(member.getByText(/2\/4/).first()).toBeVisible();
  await captain.goto('/contests/sample-video');
  await captain
    .getByRole('button', { name: new RegExp(`^${uz.contest.choose}`) })
    .first()
    .click();
  await expect(captain.getByText(uz.contest.chosen, { exact: true })).toBeVisible();
  await member.goto('/contests/sample-video');
  await expect(member.getByText(uz.contest.topicCaptain)).toBeVisible();
  await member.goto(team);
  await member.getByRole('button', { name: uz.contest.leave }).click();
  await member.getByRole('dialog').getByRole('button', { name: uz.contest.leave }).click();
  await expect(member.getByRole('button', { name: uz.contest.create })).toBeVisible();
  await captain.goto(team);
  await captain.getByRole('button', { name: uz.contest.deleteTeam }).click();
  await captain.getByRole('dialog').getByRole('button', { name: uz.contest.deleteTeam }).click();
  await expect(captain.getByRole('button', { name: uz.contest.create })).toBeVisible();
  expect(problems).toEqual([]);
});

test('a solo contest runs from the entry to the certificate, one vote for each person', async ({ browser, request }) => {
  test.setTimeout(120_000);
  const about = '/contests/sample-speaking';
  const [student, voter, admin] = await Promise.all([person(browser, 'student11'), person(browser, 'student02'), person(browser, 'admin', 'admin')]);
  const problems = watchConsole(student);
  const move = async (phase: 'EVENT_DAY' | 'VOTING') => {
    await admin.goto('/admin/contests');
    await admin.getByRole('link', { name: 'Ikki daqiqalik nutq' }).first().click();
    // Until the chosen contest arrives, the buttons still belong to the one before.
    await expect(admin.getByRole('region', { name: 'Ikki daqiqalik nutq' })).toBeVisible();
    const name = uz.admin.option[phase];
    await admin.getByRole('button', { name, exact: true }).click();
    await expect(admin.getByRole('dialog', { name: /^Ikki daqiqalik nutq: / })).toBeVisible();
    await admin.getByRole('dialog').getByRole('button', { name, exact: true }).click();
    await expect(admin.getByRole('heading', { name: uz.admin.phase.replace('{name}', name) })).toBeVisible();
  };
  await student.goto(about);
  await student.getByRole('button', { name: uz.contest.enterSolo }).click();
  await expect(student.locator('#content').getByText(uz.contest.entered)).toBeVisible();
  await student
    .getByRole('button', { name: new RegExp(`^${uz.contest.choose}`) })
    .first()
    .click();
  await expect(student.getByText(uz.contest.chosen, { exact: true })).toBeVisible();
  // Nothing can be sent before the school opens the stage.
  await student.goto(`${about}?tab=work`);
  await expect(student.getByText(uz.contest.workLater)).toBeVisible();

  await move('EVENT_DAY');
  await student.reload();
  await student.getByLabel(uz.contest.field.title).fill('My green city');
  await student.getByLabel(uz.contest.field.description).fill('My city is old and green. I like its parks and its quiet streets.');
  await student.getByRole('textbox', { name: /^Havola/ }).fill('https://youtu.be/sample-video');
  await student.getByRole('button', { name: uz.contest.submitFinal }).click();
  await expect(student.getByText(uz.contest.sent).first()).toBeVisible();

  await move('VOTING');
  await voter.goto(`${about}?tab=gallery`);
  await expect(voter.getByText('My green city')).toBeVisible();
  // Public pages never show the surname.
  await expect(voter.locator('main')).not.toContainText('chiyev');
  await voter
    .getByRole('button', { name: new RegExp(`^${uz.contest.vote}`) })
    .first()
    .click();
  await expect(voter.getByText(uz.contest.voted).first()).toBeVisible();
  await voter.reload();
  await expect(voter.getByText('Ovozlar: 1')).toBeVisible();

  await admin.goto('/admin/contests');
  await admin.getByRole('link', { name: 'Ikki daqiqalik nutq' }).first().click();
  const score = admin.getByRole('spinbutton').first();
  await score.fill('87');
  await score.locator('xpath=ancestor::form').getByRole('button', { name: uz.admin.save }).click();
  await expect(admin.getByText(uz.admin.saved)).toBeVisible();
  await admin.getByRole('button', { name: uz.admin.publish }).click();
  const dialog = admin.getByRole('dialog');
  const publish = dialog.getByRole('button', { name: uz.admin.publish });
  await expect(publish).toBeDisabled();
  await dialog.getByRole('textbox').fill('sample-speaking');
  await publish.click();
  await expect(admin.getByText(uz.admin.published)).toBeVisible();

  await student.goto(`${about}?tab=results`);
  await expect(student.getByText('87').first()).toBeVisible();
  await student.goto('/contests/certificates');
  const file = await student.request.get((await student.getByRole('link', { name: uz.contest.download }).getAttribute('href'))!);
  expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
  const address = (await student.getByRole('link', { name: uz.contest.download }).getAttribute('href'))!;
  expect((await voter.request.get(address)).status()).toBe(404);
  expect([401, 404]).toContain((await request.get(address)).status());
  await student.getByRole('link', { name: uz.contest.verify }).click();
  await expect(student.getByText(uz.contest.certificateReal)).toBeVisible();
  expect((await call(voter, 'POST', '/api/contests/votes', { teamId: 'x' })).status).toBeGreaterThanOrEqual(400);
  expect(problems).toEqual([]);
});
