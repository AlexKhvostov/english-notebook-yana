"""Read Yana's public self-assessment; never writes or awards lesson credit."""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]


def read_progress():
    config = json.loads((ROOT / 'content/firebase.json').read_text(encoding='utf-8'))
    if config['projectId'] != 'english-notebook-yana':
        raise ValueError('Ожидался проект Яны')
    request = Request(config['databaseURL'] + '/progress.json', headers={'Cache-Control': 'no-cache'})
    with urlopen(request, timeout=20) as response:
        value = json.load(response)
    if value is None:
        return {'connected': False, 'source': 'self-assessment', 'note': 'Облачных отметок ещё нет; не считать это отсутствием локального прогресса.'}
    if value.get('version') != 2:
        raise ValueError('Неизвестная версия прогресса')
    course = json.loads((ROOT / 'content/course.json').read_text(encoding='utf-8'))
    result = {'connected': True, 'source': 'self-assessment', 'revision': value['revision'],
              'syncedAt': datetime.fromtimestamp(value['updatedAt'] / 1000, timezone.utc).isoformat(), 'groups': {}}
    for kind in ['words', 'patterns']:
        known = {item['id']: item for item in course[kind]}
        counts = {stage: 0 for stage in ['new', 'working', 'archived']}
        active = []
        unknown = []
        for key, item in value.get('items', {}).get(kind, {}).items():
            if key not in known:
                unknown.append(key)
                continue
            if item['stage'] not in counts:
                raise ValueError('Неизвестное состояние')
            counts[item['stage']] += 1
            if item['stage'] == 'working':
                active.append({'id': key, 'en': known[key]['en'], 'ru': known[key]['ru'],
                               'streak': item['streak'], 'remembered': item.get('remembered', 0),
                               'forgotten': item.get('forgotten', 0), 'last': item.get('last'), 'updatedAt': item.get('updatedAt', 0)})
        active.sort(key=lambda item: (item['last'] != 'forgotten', item['streak'], -item['forgotten']))
        result['groups'][kind] = {'counts': counts, 'working': active, 'unknownIds': unknown}
    return result


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    print(json.dumps(read_progress(), ensure_ascii=False, indent=2))
