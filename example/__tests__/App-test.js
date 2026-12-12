import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

it('renders with the packed library', async () => {
  let renderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  expect(renderer.toJSON()).toBeTruthy();
  await ReactTestRenderer.act(() => renderer.unmount());
});
