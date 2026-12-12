import React, {useEffect, useState} from 'react';
import {
  Button,
  DeviceEventEmitter,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import RNHash, {CONSTANTS, JSHash, useHash, useHmac} from 'react-native-hash';

const sha256 = CONSTANTS.HashAlgorithms.sha256;
const maxFileSize = 104857600;

export default function App() {
  const [message, setMessage] = useState('hello World');
  const [filePath, setFilePath] = useState('');
  const [folderPath, setFolderPath] = useState('');
  const [url, setUrl] = useState('https://example.com/');
  const [result, setResult] = useState('');
  const [lastBatch, setLastBatch] = useState('');
  const [hash, , setHashMessage] = useHash(sha256, message);
  const [hmac, , setHmacMessage] = useHmac(CONSTANTS.HmacAlgorithms.HmacSHA256, message);
  const hasNativeHashing = typeof RNHash?.hashFile === 'function';

  useEffect(() => {
    if (!hasNativeHashing) {
      return;
    }
    const subscription = DeviceEventEmitter.addListener(
      CONSTANTS.Events.onBatchReccieved,
      batch => setLastBatch(JSON.stringify(batch)),
    );
    return () => subscription.remove();
  }, [hasNativeHashing]);

  async function run(operation) {
    setResult('Hashing…');
    try {
      const digest = await operation();
      setResult(typeof digest === 'string' ? digest : JSON.stringify(digest));
    } catch (error) {
      setResult(String(error));
    }
  }

  return (
    <ScrollView contentContainerStyle={{padding: 16}}>
      <TextInput
        accessibilityLabel="Message"
        value={message}
        onChangeText={text => {
          setMessage(text);
          setHashMessage(text);
          setHmacMessage(text);
        }}
      />
      <Text>SHA-256 {hash}</Text>
      <Text>HMAC-SHA-256 {hmac}</Text>
      <Button
        title="Hash message with Keccak-512"
        onPress={() => run(() => JSHash(message, CONSTANTS.HashAlgorithms.keccak))}
      />

      {hasNativeHashing && (
        <View>
          <Button
            title="Hash message on Android"
            onPress={() => run(() => RNHash.hashString(message, sha256))}
          />
          <Button
            title="Generate HMAC on Android"
            onPress={() => run(() => RNHash.generateHmac(
              message, 'SecretKey', CONSTANTS.HmacAlgorithms.HmacSHA256,
            ))}
          />
          <TextInput
            autoCapitalize="none"
            placeholder="Absolute path to an accessible file"
            value={filePath}
            onChangeText={setFilePath}
          />
          <Button
            disabled={!filePath}
            title="Hash file"
            onPress={() => run(() => RNHash.hashFile(filePath, sha256))}
          />
          <TextInput
            autoCapitalize="none"
            placeholder="Absolute path to an accessible folder"
            value={folderPath}
            onChangeText={setFolderPath}
          />
          <Button
            disabled={!folderPath}
            title="Hash folder"
            onPress={() => run(() => RNHash.hashFilesForFolder(
              folderPath, sha256, 0, maxFileSize, '', -1, 0,
            ))}
          />
          <Button
            disabled={!folderPath}
            title="Hash folder in batches"
            onPress={() => {
              setLastBatch('');
              run(() => RNHash.hashFilesForFolders(
                [folderPath], sha256, 0, maxFileSize, '', 3, 0,
              ));
            }}
          />
          <Text selectable>{lastBatch}</Text>
          <TextInput
            autoCapitalize="none"
            placeholder="URL"
            value={url}
            onChangeText={setUrl}
          />
          <Button
            disabled={!url}
            title="Hash URL"
            onPress={() => run(() => RNHash.hashUrl(url, 'GET', {}, sha256))}
          />
        </View>
      )}

      <Text selectable>{result}</Text>
    </ScrollView>
  );
}
