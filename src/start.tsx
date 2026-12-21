import {configured} from './config'

if (configured) {
  void import('./main')
} else {
  void import('./preview')
}
