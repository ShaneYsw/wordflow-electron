# WordFlow API 文档

> WordFlow 后端 RESTful API 接口文档。所有接口返回 JSON 格式。

**基础路径**：`/api`

**响应格式**：接口统一返回以下结构之一：

```json
// 成功
{ "data": <响应数据> }

// 或直接返回数据本身
[<数组数据>]
{ <对象数据> }

// 错误
{ "message": "错误描述" }
```

**状态码**：

| 状态码 | 含义                 |
|--------|----------------------|
| 200    | 请求成功             |
| 201    | 创建成功             |
| 400    | 请求参数错误         |
| 404    | 资源未找到           |
| 500    | 服务器内部错误       |

---

## 目录

- [词库管理](#1-词库管理)
  - [1.1 获取词库列表](#11-获取词库列表)
  - [1.2 创建词库](#12-创建词库)
  - [1.3 更新词库](#13-更新词库)
  - [1.4 删除词库](#14-删除词库)
- [单词管理](#2-单词管理)
  - [2.1 获取词库单词列表](#21-获取词库单词列表)
- [学习会话](#3-学习会话)
  - [3.1 获取学习词列表](#31-获取学习词列表)
  - [3.2 完成学习会话](#32-完成学习会话)
- [复习系统](#4-复习系统)
  - [4.1 获取今日复习数量](#41-获取今日复习数量)
  - [4.2 获取复习队列](#42-获取复习队列)
  - [4.3 提交答案](#43-提交答案)
- [统计](#5-统计)
  - [5.1 获取概览统计](#51-获取概览统计)
  - [5.2 获取日历数据](#52-获取日历数据)
- [搜索](#6-搜索)
  - [6.1 全局搜索单词](#61-全局搜索单词)

---

## 1. 词库管理

### 1.1 获取词库列表

获取当前用户所有词库及其统计信息。

```
GET /api/wordbooks
```

**响应示例**：

```json
{
  "data": [
    {
      "id": "wb_001",
      "name": "四级核心词汇",
      "description": "大学英语四级考试核心词汇",
      "language": "en",
      "wordCount": 120,
      "masteredCount": 45,
      "levelDistNew": 30,
      "levelDistLearning": 25,
      "levelDistReviewing": 20,
      "levelDistKnown": 45,
      "createdAt": "2026-01-15T08:00:00.000Z",
      "updatedAt": "2026-06-01T12:00:00.000Z"
    }
  ]
}
```

**字段说明**：

| 字段               | 类型   | 说明                                       |
|--------------------|--------|--------------------------------------------|
| id                 | string | 词库唯一标识                                |
| name               | string | 词库名称                                    |
| description        | string | 词库描述（可选）                            |
| language           | string | 语言代码，如 `en`, `ja`, `ko`, `fr`, `de`  |
| wordCount          | number | 词库内单词总数                              |
| masteredCount      | number | 已掌握单词数（Known 等级）                  |
| levelDistNew       | number | New 等级单词数                              |
| levelDistLearning  | number | Learning 等级单词数                         |
| levelDistReviewing | number | Reviewing 等级单词数                        |
| levelDistKnown     | number | Known 等级单词数                            |
| createdAt          | string | ISO 8601 创建时间                           |
| updatedAt          | string | ISO 8601 更新时间                           |

---

### 1.2 创建词库

创建一个新的词库。

```
POST /api/wordbooks
```

**请求体**：

```json
{
  "name": "雅思词汇",
  "description": "雅思考试高频词汇整理",
  "language": "en"
}
```

**字段说明**：

| 字段        | 类型   | 必填 | 说明                         |
|-------------|--------|------|------------------------------|
| name        | string | 是   | 词库名称，最长 50 字符       |
| description | string | 否   | 词库描述，最长 200 字符      |
| language    | string | 否   | 语言代码，默认 `en`          |

**响应**：返回创建的词库对象（同 1.1 中单个词库结构），状态码 **201**。

```json
{
  "data": {
    "id": "wb_002",
    "name": "雅思词汇",
    "description": "雅思考试高频词汇整理",
    "language": "en",
    "wordCount": 0,
    "masteredCount": 0,
    "levelDistNew": 0,
    "levelDistLearning": 0,
    "levelDistReviewing": 0,
    "levelDistKnown": 0,
    "createdAt": "2026-06-02T10:00:00.000Z",
    "updatedAt": "2026-06-02T10:00:00.000Z"
  }
}
```

---

### 1.3 更新词库

更新指定词库的元信息。

```
PUT /api/wordbooks/:id
```

**路径参数**：

| 参数 | 说明     |
|------|----------|
| id   | 词库 ID  |

**请求体**（所有字段可选）：

```json
{
  "name": "雅思核心词汇",
  "description": "雅思考试核心高频词汇（更新版）",
  "language": "en"
}
```

**响应**：返回更新后的词库对象。

```json
{
  "data": { /* 同 1.1 单个词库结构 */ }
}
```

---

### 1.4 删除词库

删除指定词库及其所有单词和学习记录。

```
DELETE /api/wordbooks/:id
```

**路径参数**：

| 参数 | 说明     |
|------|----------|
| id   | 词库 ID  |

**响应**：

```json
{
  "data": { "success": true }
}
```

---

## 2. 单词管理

### 2.1 获取词库单词列表

获取指定词库内所有单词。

```
GET /api/wordbooks/:wordbookId/words
```

**路径参数**：

| 参数        | 说明     |
|-------------|----------|
| wordbookId  | 词库 ID  |

**响应示例**：

```json
{
  "data": [
    {
      "id": "w_001",
      "wordbookId": "wb_001",
      "word": "abandon",
      "definition": "抛弃，放弃",
      "partOfSpeech": "v",
      "phoneticUk": "/əˈbændən/",
      "phoneticUs": "/əˈbændən/",
      "exampleSentence": "He abandoned his plan to travel abroad.",
      "notes": "注意拼写，不要遗漏 'a'",
      "level": 0,
      "createdAt": "2026-01-15T08:00:00.000Z",
      "updatedAt": "2026-01-15T08:00:00.000Z"
    }
  ]
}
```

**字段说明**：

| 字段            | 类型   | 说明                          |
|-----------------|--------|-------------------------------|
| id              | string | 单词唯一标识                  |
| wordbookId      | string | 所属词库 ID                   |
| word            | string | 单词原文                      |
| definition      | string | 释义                          |
| partOfSpeech    | string | 词性代码（见下方表格）        |
| phoneticUk      | string | 英式音标（可选）              |
| phoneticUs      | string | 美式音标（可选）              |
| exampleSentence | string | 例句（可选）                  |
| notes           | string | 个人笔记（可选）              |
| level           | number | Leitner 等级 (0-3)            |
| createdAt       | string | ISO 8601 创建时间             |
| updatedAt       | string | ISO 8601 更新时间             |

**词性代码表**：

| 代码     | 说明   |
|----------|--------|
| n        | 名词   |
| v        | 动词   |
| adj      | 形容词 |
| adv      | 副词   |
| prep     | 介词   |
| conj     | 连词   |
| pron     | 代词   |
| interj   | 感叹词 |
| art      | 冠词   |
| other    | 其他   |

---

## 3. 学习会话

### 3.1 获取学习词列表

获取某词库的待学习单词列表。支持按模式返回不同数量的单词。

```
GET /api/study/session/:wordbookId?mode=card
```

**路径参数**：

| 参数        | 说明     |
|-------------|----------|
| wordbookId  | 词库 ID  |

**查询参数**：

| 参数 | 类型   | 必填 | 默认值 | 说明                                           |
|------|--------|------|--------|------------------------------------------------|
| mode | string | 否   | card   | 学习模式：`card` / `quiz` / `spelling`        |

**模式说明**：

| 模式      | 说明                         | 典型返回词数 |
|-----------|------------------------------|-------------|
| card      | 卡片浏览，需要单词全部字段   | 10-20       |
| quiz      | 选择题，需要干扰词           | 10-20       |
| spelling  | 拼写模式，需要单词和释义     | 10-20       |

**响应示例**：

```json
{
  "data": [
    {
      "id": "w_001",
      "word": "abandon",
      "definition": "抛弃，放弃",
      "partOfSpeech": "v",
      "phoneticUk": "/əˈbændən/",
      "phoneticUs": "/əˈbændən/",
      "exampleSentence": "He abandoned his plan to travel abroad.",
      "notes": "注意拼写",
      "level": 0
    }
  ]
}
```

---

### 3.2 完成学习会话

记录一次学习会话的完成情况，更新统计数据。

```
POST /api/study/session/complete
```

**请求体**：

```json
{
  "wordbookId": "wb_001",
  "mode": "card",
  "wordCount": 15,
  "correctCount": 12,
  "incorrectCount": 3,
  "durationSeconds": 320
}
```

**字段说明**：

| 字段            | 类型   | 必填 | 说明                 |
|-----------------|--------|------|----------------------|
| wordbookId      | string | 是   | 词库 ID              |
| mode            | string | 是   | 学习模式             |
| wordCount       | number | 是   | 本次会话总题数       |
| correctCount    | number | 是   | 答对数               |
| incorrectCount  | number | 是   | 答错数               |
| durationSeconds | number | 是   | 会话持续秒数         |

**响应**：

```json
{
  "data": { "success": true }
}
```

---

## 4. 复习系统

### 4.1 获取今日复习数量

获取所有词库今日待复习的单词总数。

```
GET /api/review/today/count
```

**响应示例**：

```json
{
  "data": {
    "count": 23
  }
}
```

或：

```json
{
  "total": 23
}
```

**响应字段**：

| 字段  | 类型   | 说明                     |
|-------|--------|--------------------------|
| count | number | 今日待复习单词总数       |

---

### 4.2 获取复习队列

获取指定词库的今日复习队列，按 Leitner 优先级排序。

```
GET /api/review/today?wordbookId=wb_001
```

**查询参数**：

| 参数        | 类型   | 必填 | 说明                        |
|-------------|--------|------|-----------------------------|
| wordbookId  | string | 否   | 词库 ID，不传则返回所有词库 |

**响应示例**：

```json
{
  "data": [
    {
      "id": "w_001",
      "word": "abandon",
      "definition": "抛弃，放弃",
      "partOfSpeech": "v",
      "exampleSentence": "He abandoned his plan.",
      "level": 1
    }
  ]
}
```

**排序规则**：按等级升序排列（New → Learning → Reviewing → Known），同级按上次复习时间升序。

---

### 4.3 提交答案

提交一个单词的复习答案，触发 Leitner 等级升降逻辑。

```
POST /api/review/answer/:wordId
```

**路径参数**：

| 参数    | 说明     |
|---------|----------|
| wordId  | 单词 ID  |

**请求体**：

```json
{
  "correct": true
}
```

**字段说明**：

| 字段    | 类型    | 必填 | 说明             |
|---------|---------|------|------------------|
| correct | boolean | 是   | 是否回答正确     |

**Leitner 升降规则**：

| 当前等级   | correct=true            | correct=false           |
|------------|-------------------------|-------------------------|
| 0 (New)    | 升至 1 (Learning)       | 保持 0 (New)           |
| 1 (Learning)| 升至 2 (Reviewing)     | 降至 0 (New)           |
| 2 (Reviewing)| 升至 3 (Known)        | 降至 1 (Learning)      |
| 3 (Known)  | 保持 3 (Known)          | 降至 2 (Reviewing)     |

**响应示例**：

```json
{
  "data": {
    "newLevel": 2,
    "nextReviewDate": "2026-06-05T00:00:00.000Z"
  }
}
```

**响应字段**：

| 字段           | 类型   | 说明                     |
|----------------|--------|--------------------------|
| newLevel       | number | 新等级 (0-3)             |
| nextReviewDate | string | ISO 8601 下次复习时间    |

---

## 5. 统计

### 5.1 获取概览统计

获取用户学习数据的概要统计。

```
GET /api/stats/overview
```

**响应示例**：

```json
{
  "data": {
    "totalDays": 45,
    "todayStudied": 15,
    "mastered": 120,
    "accuracy": 78.5
  }
}
```

**字段说明**：

| 字段          | 类型   | 说明                     |
|---------------|--------|--------------------------|
| totalDays     | number | 累计学习天数             |
| todayStudied  | number | 今日已学习单词数         |
| mastered      | number | 累计掌握单词数（Known）  |
| accuracy      | number | 总正确率百分比 (0-100)   |

---

### 5.2 获取日历数据

获取指定年月的每日学习记录，用于渲染热力图。

```
GET /api/stats/calendar?year=2026&month=6
```

**查询参数**：

| 参数  | 类型   | 必填 | 说明     |
|-------|--------|------|----------|
| year  | number | 是   | 年份     |
| month | number | 是   | 月份 1-12 |

**响应示例**：

```json
{
  "data": [
    { "date": "2026-06-01", "count": 15 },
    { "date": "2026-06-02", "count": 22 },
    { "date": "2026-06-03", "count": 0 }
  ]
}
```

**字段说明**：

| 字段  | 类型   | 说明                     |
|-------|--------|--------------------------|
| date  | string | 日期 YYYY-MM-DD          |
| count | number | 当日学习单词数           |

> 热力图渲染级别：0 词 = level 0, 1-5 词 = level 1, 6-15 词 = level 2, 16-30 词 = level 3, >30 词 = level 4。

---

## 6. 搜索

### 6.1 全局搜索单词

跨词库模糊搜索单词，支持按单词原文和释义匹配。

```
GET /api/search?q=aban
```

**查询参数**：

| 参数 | 类型   | 必填 | 说明             |
|------|--------|------|------------------|
| q    | string | 是   | 搜索关键词       |

**响应示例**：

```json
{
  "data": [
    {
      "id": "w_001",
      "word": "abandon",
      "definition": "抛弃，放弃",
      "partOfSpeech": "v",
      "level": 1,
      "wordbookId": "wb_001",
      "wordbookName": "四级核心词汇"
    },
    {
      "id": "w_042",
      "word": "abandonment",
      "definition": "放弃，遗弃",
      "partOfSpeech": "n",
      "level": 0,
      "wordbookId": "wb_002",
      "wordbookName": "雅思词汇"
    }
  ]
}
```

**字段说明**：

| 字段          | 类型   | 说明               |
|---------------|--------|--------------------|
| id            | string | 单词 ID            |
| word          | string | 单词原文           |
| definition    | string | 释义               |
| partOfSpeech  | string | 词性代码           |
| level         | number | Leitner 等级 (0-3) |
| wordbookId    | string | 所属词库 ID        |
| wordbookName  | string | 所属词库名称       |

---

## 附录

### 通用错误响应

```json
{
  "message": "词库未找到"
}
```

```json
{
  "message": "请求参数错误",
  "errors": {
    "name": "词库名称不能为空"
  }
}
```

### 数据模型

```typescript
// 词库
interface Wordbook {
  id: string;
  name: string;
  description?: string;
  language: string;
  wordCount: number;
  masteredCount: number;
  levelDistNew: number;
  levelDistLearning: number;
  levelDistReviewing: number;
  levelDistKnown: number;
  createdAt: string;
  updatedAt: string;
}

// 单词
interface Word {
  id: string;
  wordbookId: string;
  word: string;
  definition: string;
  partOfSpeech?: 'n' | 'v' | 'adj' | 'adv' | 'prep' | 'conj' | 'pron' | 'interj' | 'art' | 'other';
  phoneticUk?: string;
  phoneticUs?: string;
  exampleSentence?: string;
  notes?: string;
  level: 0 | 1 | 2 | 3;
  createdAt: string;
  updatedAt: string;
}

// 学习记录
interface StudyRecord {
  id: string;
  wordId: string;
  wordbookId: string;
  correct: boolean;
  levelBefore: number;
  levelAfter: number;
  studiedAt: string;
}

// 统计数据
interface StatsOverview {
  totalDays: number;
  todayStudied: number;
  mastered: number;
  accuracy: number;
}
```

---

*文档版本：1.0 | 最后更新：2026-06-02*
