import {act, renderHook, waitFor} from '@testing-library/react-native';
import {encodeBytes} from 'react-native-hash/codecs';
import {useHmac} from 'react-native-hash/hooks';
import {useHmacSha256} from 'react-native-hash/hooks/hmac-sha256';

const expected = '9c196e32dc0175f86f4b1cb89289d6619de6bee699e4c378e68309ed97a1a6ab';

test('the opt-in aggregate HMAC hook waits for an explicit key', async () => {
  const {result} = await renderHook(() => useHmac('HmacSHA256', 'abc'));
  expect(result.current[0]).toBeUndefined();
  await act(() => result.current[3]('key'));
  await waitFor(() => expect(result.current[0]).toBe(expected));
});

test('the narrow HMAC hook accepts byte inputs and returns a tag', async () => {
  const {result} = await renderHook(useHmacSha256);
  let tag;
  await act(async () => {
    tag = await result.current[0](Uint8Array.of(97, 98, 99), Uint8Array.of(107, 101, 121));
  });
  expect(encodeBytes(tag, 'hex')).toBe(expected);
  expect(result.current.slice(1)).toEqual([false, null]);
});
