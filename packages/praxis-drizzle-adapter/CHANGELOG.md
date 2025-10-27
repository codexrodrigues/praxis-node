## 0.1.1

- `locate` now returns `{ position, page? }`, where `position` is the zero-based absolute index in the filtered, sorted dataset. The controller uses `position` with request `size` to compute the correct `page`.

