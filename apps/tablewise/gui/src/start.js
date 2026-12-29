try {
  const access = new URLSearchParams(location.hash.slice(1)).get('access');
  if (access) {
    history.replaceState(null,'',location.pathname+'#home');
    ({csrf} = await request('/session','POST',{token:access}));
  } else ({csrf} = await request('/session'));
  readRoute();
  await action(refresh);
} catch(error) { showError(error); }
