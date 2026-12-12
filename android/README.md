# Android

The React Native app autolinks the library from the npm package. To verify the
native module, use the packed example and the Android smoke job described by
the [compatibility workflow](../.github/workflows/compatibility.yml).

With JDK 17 and the current Android SDK installed, run the library's Java tests
from this directory:

```sh
./gradlew testDebugUnitTest
```
