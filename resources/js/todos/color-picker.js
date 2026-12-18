function todoHexToHsv(hex) {
    const value = hex.slice(1);
    const red = parseInt(value.slice(0, 2), 16) / 255;
    const green = parseInt(value.slice(2, 4), 16) / 255;
    const blue = parseInt(value.slice(4, 6), 16) / 255;
    const maximum = Math.max(red, green, blue);
    const minimum = Math.min(red, green, blue);
    const delta = maximum - minimum;
    let hue = 0;

    if (delta !== 0) {
        if (maximum === red) {
            hue = 60 * (((green - blue) / delta) % 6);
        } else if (maximum === green) {
            hue = 60 * ((blue - red) / delta + 2);
        } else {
            hue = 60 * ((red - green) / delta + 4);
        }
    }

    return {
        hue: (hue + 360) % 360,
        saturation: maximum === 0 ? 0 : (delta / maximum) * 100,
        value: maximum * 100,
    };
}

function todoHsvToHex(hue, saturation, value) {
    const normalizedHue = ((hue % 360) + 360) % 360;
    const normalizedSaturation = saturation / 100;
    const normalizedValue = value / 100;
    const chroma = normalizedValue * normalizedSaturation;
    const secondary = chroma * (1 - Math.abs(((normalizedHue / 60) % 2) - 1));
    const offset = normalizedValue - chroma;
    let channels;

    if (normalizedHue < 60) {
        channels = [chroma, secondary, 0];
    } else if (normalizedHue < 120) {
        channels = [secondary, chroma, 0];
    } else if (normalizedHue < 180) {
        channels = [0, chroma, secondary];
    } else if (normalizedHue < 240) {
        channels = [0, secondary, chroma];
    } else if (normalizedHue < 300) {
        channels = [secondary, 0, chroma];
    } else {
        channels = [chroma, 0, secondary];
    }

    return `#${channels.map((channel) => Math.round((channel + offset) * 255).toString(16).padStart(2, '0')).join('')}`;
}

function setTodoColorPickerState(type, hue, saturation, value) {
    const colorInput = document.getElementById(`${type}-color-input`);
    const colorPlane = document.getElementById(`${type}-color-plane`);
    const hueInput = document.getElementById(`${type}-color-hue`);
    const colorPreview = document.getElementById(`${type}-color-preview`);
    const customColorInput = document.getElementById(`${type}-color-custom`);

    if (!colorInput || !colorPlane || !hueInput || !colorPreview || !customColorInput) {
        return;
    }

    const normalizedHue = Math.round(((hue % 360) + 360) % 360);
    const normalizedSaturation = Math.round(Math.max(0, Math.min(100, saturation)));
    const normalizedValue = Math.round(Math.max(0, Math.min(100, value)));
    const color = todoHsvToHex(normalizedHue, normalizedSaturation, normalizedValue);
    const cursor = colorPlane.querySelector('.todo-color-plane-cursor');

    colorPlane.dataset.hue = String(normalizedHue);
    colorPlane.dataset.saturation = String(normalizedSaturation);
    colorPlane.dataset.value = String(normalizedValue);
    colorPlane.style.setProperty('--picker-hue', String(normalizedHue));
    hueInput.style.setProperty('--picker-hue', String(normalizedHue));
    hueInput.value = String(normalizedHue);
    colorInput.value = color;
    colorPreview.style.setProperty('--swatch-color', color);
    customColorInput.value = color;
    customColorInput.removeAttribute('aria-invalid');

    if (cursor) {
        cursor.style.left = `${normalizedSaturation}%`;
        cursor.style.top = `${100 - normalizedValue}%`;
    }
}

export function syncTodoColorPicker(type, colorValue) {
    const color = /^#[0-9a-f]{6}$/i.test(colorValue) ? colorValue : '#6366f1';
    const hsv = todoHexToHsv(color);
    setTodoColorPickerState(type, hsv.hue, hsv.saturation, hsv.value);
}

export function updateTodoColorHue(type, hue) {
    const colorPlane = document.getElementById(`${type}-color-plane`);
    if (!colorPlane) {
        return;
    }

    setTodoColorPickerState(
        type,
        Number(hue),
        Number(colorPlane.dataset.saturation ?? 100),
        Number(colorPlane.dataset.value ?? 100)
    );
}

function updateTodoColorFromPointer(event, type) {
    const colorPlane = document.getElementById(`${type}-color-plane`);
    if (!colorPlane) {
        return;
    }

    const bounds = colorPlane.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) {
        return;
    }

    const saturation = ((event.clientX - bounds.left) / bounds.width) * 100;
    const value = 100 - ((event.clientY - bounds.top) / bounds.height) * 100;
    setTodoColorPickerState(type, Number(colorPlane.dataset.hue ?? 245), saturation, value);
}

export function startTodoColorPick(event, type) {
    if (event.button !== 0) {
        return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    updateTodoColorFromPointer(event, type);
}

export function moveTodoColorPick(event, type) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        updateTodoColorFromPointer(event, type);
    }
}

export function handleTodoColorPlaneKeydown(event, type) {
    const colorPlane = document.getElementById(`${type}-color-plane`);
    if (!colorPlane) {
        return;
    }

    const step = event.shiftKey ? 5 : 1;
    let saturation = Number(colorPlane.dataset.saturation ?? 100);
    let value = Number(colorPlane.dataset.value ?? 100);

    if (event.key === 'ArrowLeft') {
        saturation -= step;
    } else if (event.key === 'ArrowRight') {
        saturation += step;
    } else if (event.key === 'ArrowDown') {
        value -= step;
    } else if (event.key === 'ArrowUp') {
        value += step;
    } else {
        return;
    }

    event.preventDefault();
    setTodoColorPickerState(type, Number(colorPlane.dataset.hue ?? 245), saturation, value);
}

export function updateTodoCustomColor(type, input) {
    const color = input.value.trim();

    if (!/^#[0-9a-f]{6}$/i.test(color)) {
        input.setAttribute('aria-invalid', 'true');
        return;
    }

    syncTodoColorPicker(type, color);
}
