# Runtime measurement

Verify the output before timing. Compare equivalent byte ranges, encodings, operation counts and key reuse. Identify the actual provider, including JavaScript fallback, optional Wasm, linked Android or Apple code, or Expo. Separate first use from warmed calls. Include encoding, byte copies, dispatch and bridge overhead in end-to-end measurements.

For mobile claims, use a release build on representative hardware. Record the app build, React Native and Hermes versions, OS, device, input sizes, repetitions and median latency or throughput. Measure JS thread responsiveness and peak memory for large inputs. A Node VM or Hermes compiler check establishes no device timing.

For file work, compare identical fixtures, storage providers, batch sizes and filters. Include empty folders, many small files and a large file. Record cache state, cancellation latency and temporary storage. In the repository, use the file-performance job in `.github/workflows/compatibility.yml` to compare the baseline and candidate. Report regressions and platform limitations alongside gains.
