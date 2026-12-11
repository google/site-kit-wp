/**
 * Google Site Kit components.
 *
 * Site Kit by Google, Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * External dependencies
 */
import Dialog, {
	DialogContent,
	DialogFooter,
	DialogTitle,
} from '@material/react-dialog';
import { Option } from '@material/react-select';
import Tab from '@material/react-tab';
import TabBar from '@material/react-tab-bar';

/**
 * Internal dependencies
 */
import ActionLink from './ActionLink';
import Button from './Button';
import Checkbox from './Checkbox';
import Chip from './Chip';
import CircularProgress from './CircularProgress';
import Menu from './Menu';
import Popper from './Popper';
import ProgressBar from './ProgressBar';
import Radio from './Radio';
import Select from './Select';
import SpinnerButton, { SPINNER_POSITION } from './SpinnerButton';
import Switch from './Switch';
import TextField, { HelperText } from './TextField';
import Tooltip from './Tooltip';

const Components = {
	ActionLink,
	Button,
	Checkbox,
	Chip,
	CircularProgress,
	Dialog,
	DialogTitle,
	DialogContent,
	DialogFooter,
	HelperText,
	Menu,
	Option,
	Popper,
	ProgressBar,
	Radio,
	Select,
	SpinnerButton,
	SPINNER_POSITION,
	Switch,
	Tab,
	TabBar,
	TextField,
	Tooltip,
};

export default Components;
