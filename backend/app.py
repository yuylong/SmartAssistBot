from flask import Flask, request, jsonify, Response, stream_with_context
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager, create_access_token, verify_jwt_in_request, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename
from datetime import datetime, timedelta
import os
import requests
import json
from urllib.parse import urlparse, urljoin
import hashlib
from dotenv import load_dotenv

# 加载环境变量，便于本地调试（.env）
load_dotenv()

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')

# 数据库连接：优先使用环境变量 DATABASE_URL；如果未设置，则回退到本地 sqlite 文件
db_url = os.environ.get('DATABASE_URL')
if not db_url:
    db_url = 'sqlite:///aicallcenter.db'
app.config['SQLALCHEMY_DATABASE_URI'] = db_url
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'jwt-secret-string')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=24)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# 确保上传文件夹存在
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

db = SQLAlchemy(app)
jwt = JWTManager(app)
CORS(app)

# 数据库模型
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    display_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(128))
    user_type = db.Column(db.String(20), default='user')  # 'admin' or 'user'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'displayName': self.display_name,
            'email': self.email,
            'userType': self.user_type,
            'createdAt': self.created_at.isoformat()
        }

class Document(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(255), nullable=False)
    type = db.Column(db.String(20), nullable=False)  # 'file' or 'url'
    file_path = db.Column(db.String(500))
    url = db.Column(db.String(500))
    priority = db.Column(db.Integer, default=1)
    size = db.Column(db.Integer)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'type': self.type,
            'url': self.url,
            'priority': self.priority,
            'size': self.size,
            'createdAt': self.created_at.isoformat()
        }

class AIToken(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    token = db.Column(db.Text, nullable=False)
    is_active = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_used = db.Column(db.DateTime)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'token': self.token,
            'isActive': self.is_active,
            'createdAt': self.created_at.isoformat(),
            'lastUsed': self.last_used.isoformat() if self.last_used else None
        }

class ChatSession(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(255))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'createdAt': self.created_at.isoformat(),
            'updatedAt': self.updated_at.isoformat()
        }

class ChatMessage(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('chat_session.id'), nullable=False)
    content = db.Column(db.Text, nullable=False)
    sender = db.Column(db.String(20), nullable=False)  # 'user' or 'ai'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': str(self.id),
            'content': self.content,
            'sender': self.sender,
            'timestamp': self.created_at.isoformat()
        }

# 工具函数
def admin_required(f):
    def decorated_function(*args, **kwargs):
        verify_jwt_in_request()
        current_user_id = get_jwt_identity()
        user = db.session.get(User, int(current_user_id))
        if not user or user.user_type != 'admin':
            return jsonify({'error': 'Admin access required'}), 403
        return f(*args, **kwargs)
    decorated_function.__name__ = f.__name__
    return decorated_function

def get_active_ai_token():
    token = AIToken.query.filter_by(is_active=True).first()
    return token.token if token else None

def get_active_ai_token_row():
    return AIToken.query.filter_by(is_active=True).first()

def _safe_int(value, default=1, min_value=1, max_value=100):
    try:
        if value is None or value == '':
            return default
        iv = int(value)
        if iv < min_value:
            iv = min_value
        if iv > max_value:
            iv = max_value
        return iv
    except (ValueError, TypeError):
        return default

@app.errorhandler(413)
def handle_file_too_large(e):
    return jsonify({'error': 'File too large (max 16MB)'}), 413

def call_deepseek_api(message, documents_context=""):
    """调用 DeepSeek API"""
    token_row = get_active_ai_token_row()
    token = token_row.token if token_row else None
    if not token_row:
        return "系统正在维护中，请稍后再试。"
    
    try:
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }
        
        system_prompt = f"""
        你是一个专业的产品客服助手。请根据以下产品文档内容回答用户的问题：

        {documents_context}

        请用专业、友好的语气回答用户的问题。如果文档中没有相关信息，请诚实地告知用户。
        """
        
        data = {
            "model": "deepseek-chat",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": message}
            ],
            "temperature": 0.7,
            "max_tokens": 1000
        }
        
        response = requests.post(
            'https://api.deepseek.com/v1/chat/completions',
            headers=headers,
            json=data,
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            result = response.json()
            content = result['choices'][0]['message']['content']
            # 更新 token 使用时间
            try:
                token_row.last_used = datetime.utcnow()
                db.session.commit()
            except Exception:
                db.session.rollback()
            return content
        else:
            return "抱歉，AI服务暂时不可用，请稍后重试。"
            
    except Exception as e:
        print(f"DeepSeek API error: {e}")
        return "抱歉，处理您的请求时发生了错误。"

def call_deepseek_api_stream(message, documents_context=""):
    """流式调用 DeepSeek，逐步 yield 文本增量"""
    token_row = get_active_ai_token_row()
    token = token_row.token if token_row else None
    if not token_row:
        yield 'data: {"delta":"系统正在维护中，请稍后再试。"}\n\n'
        yield 'event: done\ndata: {}\n\n'
        return
    system_prompt = f"""
你是一个专业的产品客服助手。请根据以下产品文档内容回答用户的问题：

{documents_context}

请用专业、友好的语气回答用户的问题。如果文档中没有相关信息，请诚实地告知用户。
"""
    data = {
        "model": "deepseek-chat",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": message}
        ],
        "temperature": 0.7,
        "max_tokens": 1000,
        "stream": True
    }
    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json'
    }
    full_content = []
    try:
        with requests.post('https://api.deepseek.com/v1/chat/completions', headers=headers, json=data, timeout=60, stream=True) as r:
            if r.status_code != 200:
                yield 'data: {"delta":"抱歉，AI服务暂时不可用。"}\n\n'
            else:
                for line in r.iter_lines(decode_unicode=True):
                    if not line:
                        continue
                    if line.startswith('data:'):
                        payload = line[5:].strip()
                        if payload == '[DONE]':
                            break
                        try:
                            obj = json.loads(payload)
                            delta = obj.get('choices', [{}])[0].get('delta', {}).get('content')
                            if delta:
                                full_content.append(delta)
                                safe_delta = json.dumps(delta, ensure_ascii=False)
                                yield f'data: {{"delta": {safe_delta}}}\n\n'
                        except Exception:
                            continue
        # 完成
        final_text = ''.join(full_content) if full_content else ''
        token_row.last_used = datetime.utcnow()
        try:
            db.session.commit()
        except Exception:
            db.session.rollback()
        safe_final = json.dumps(final_text, ensure_ascii=False)
        yield f'event: done\ndata: {{"text": {safe_final}}}\n\n'
    except Exception as e:
        print('DeepSeek stream error', e)
        yield 'data: {"delta":"[流式传输出错]"}\n\n'
        yield 'event: done\ndata: {}\n\n'

# API 路由
@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json()
    
    if User.query.filter_by(username=data['username']).first():
        return jsonify({'error': 'Username already exists'}), 400
    
    if User.query.filter_by(email=data['email']).first():
        return jsonify({'error': 'Email already exists'}), 400
    
    user = User(
        username=data['username'],
        display_name=data['displayName'],
        email=data['email'],
        user_type='user'
    )
    user.set_password(data['password'])
    
    db.session.add(user)
    db.session.commit()
    
    return jsonify({'message': 'User created successfully'}), 201

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    user = User.query.filter_by(username=data['username']).first()
    
    if user and user.check_password(data['password']):
        access_token = create_access_token(identity=str(user.id))
        return jsonify({
            'token': access_token,
            'user': user.to_dict()
        })
    
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/auth/me', methods=['GET'])
def get_current_user():
    verify_jwt_in_request()
    current_user_id = get_jwt_identity()
    user = db.session.get(User, int(current_user_id))
    
    if user:
        return jsonify(user.to_dict())
    
    return jsonify({'error': 'User not found'}), 404

@app.route('/api/system/status', methods=['GET'])
def system_status():
    active_token = get_active_ai_token()
    status = 'active' if active_token else 'maintenance'
    return jsonify({'status': status})

# 仪表盘统计接口
@app.route('/api/dashboard/summary', methods=['GET'])
def dashboard_summary():
    try:
        verify_jwt_in_request()
        uid = int(get_jwt_identity())
        user = db.session.get(User, uid)
        if not user:
            return jsonify({'error': 'User not found'}), 404

        # 公共统计（用户自身相关 + 系统状态）
        active_token_row = get_active_ai_token_row()
        status = 'active' if active_token_row else 'maintenance'
        user_session_count = ChatSession.query.filter_by(user_id=uid).count()
        user_message_count = db.session.query(ChatMessage).join(ChatSession, ChatMessage.session_id == ChatSession.id).filter(ChatSession.user_id == uid).count()
        document_count = Document.query.count()

        data = {
            'systemStatus': status,
            'userSessionCount': user_session_count,
            'userMessageCount': user_message_count,
            'documentCount': document_count,
        }

        # 管理员附加全局统计
        if user.user_type == 'admin':
            data.update({
                'userCount': User.query.count(),
                'tokenCount': AIToken.query.count(),
                'activeToken': active_token_row.name if active_token_row else None,
                'activeTokenLastUsed': active_token_row.last_used.isoformat() if active_token_row and active_token_row.last_used else None,
                'totalChatSessions': ChatSession.query.count(),
                'totalChatMessages': ChatMessage.query.count(),
                'recentDocuments': [d.to_dict() for d in Document.query.order_by(Document.created_at.desc()).limit(5)]
            })

        return jsonify(data)
    except Exception as e:
        print(f"Error in dashboard_summary: {e}")
        return jsonify({'error': 'Failed to load summary'}), 422

# 聊天相关路由
@app.route('/api/chat/sessions', methods=['GET'])
def list_sessions():
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    sessions = ChatSession.query.filter_by(user_id=uid).order_by(ChatSession.updated_at.desc()).all()
    return jsonify([s.to_dict() for s in sessions])

@app.route('/api/chat/sessions', methods=['POST'])
def create_session():
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    data = request.get_json() or {}
    title = data.get('title')
    session = ChatSession(user_id=uid, title=title)
    db.session.add(session)
    db.session.commit()
    return jsonify(session.to_dict()), 201

@app.route('/api/chat/sessions/<int:session_id>', methods=['DELETE'])
def delete_session(session_id):
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    session = db.session.get(ChatSession, session_id)
    if not session:
        return jsonify({'error': 'Session not found'}), 404
    if session.user_id != uid:
        return jsonify({'error': 'No permission'}), 403
    ChatMessage.query.filter_by(session_id=session.id).delete()
    db.session.delete(session)
    db.session.commit()
    return jsonify({'message': 'Session deleted'})

@app.route('/api/chat/sessions/<int:session_id>', methods=['PATCH'])
def update_session(session_id):
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    session = db.session.get(ChatSession, session_id)
    if not session:
        return jsonify({'error': 'Session not found'}), 404
    if session.user_id != uid:
        return jsonify({'error': 'No permission'}), 403
    data = request.get_json() or {}
    title = data.get('title', '').strip()
    if title:
        session.title = title[:255]
    session.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify(session.to_dict())

@app.route('/api/chat/sessions/<int:session_id>/messages', methods=['GET'])
def get_session_messages(session_id):
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    session = db.session.get(ChatSession, session_id)
    if not session:
        return jsonify({'error': 'Session not found'}), 404
    if session.user_id != uid:
        return jsonify({'error': 'No permission'}), 403
    messages = ChatMessage.query.filter_by(session_id=session_id).order_by(ChatMessage.created_at.asc()).all()
    return jsonify([m.to_dict() for m in messages])

@app.route('/api/chat/sessions/<int:session_id>/messages', methods=['POST'])
def post_message(session_id):
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    session = db.session.get(ChatSession, session_id)
    if not session:
        return jsonify({'error': 'Session not found'}), 404
    if session.user_id != uid:
        return jsonify({'error': 'No permission'}), 403
    data = request.get_json()
    content = data.get('message', '').strip()
    if not content:
        return jsonify({'error': 'Empty message'}), 400
    # 保存用户消息
    user_msg = ChatMessage(session_id=session.id, content=content, sender='user')
    db.session.add(user_msg)
    # 文档上下文（简化）
    documents = Document.query.order_by(Document.priority.desc()).all()
    documents_context = "\n".join([f"文档: {doc.name}" for doc in documents[:5]])
    # AI 回复
    ai_reply = call_deepseek_api(content, documents_context)
    ai_msg = ChatMessage(session_id=session.id, content=ai_reply, sender='ai')
    db.session.add(ai_msg)
    # 设置会话标题（首次）
    if not session.title:
        session.title = content[:30]
    session.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify({'messages': [user_msg.to_dict(), ai_msg.to_dict()], 'session': session.to_dict()})

@app.route('/api/chat/sessions/<int:session_id>/messages/stream', methods=['POST'])
def post_message_stream(session_id):
    """流式发送 AI 回复 (SSE)"""
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    session = db.session.get(ChatSession, session_id)
    if not session:
        return jsonify({'error': 'Session not found'}), 404
    if session.user_id != uid:
        return jsonify({'error': 'No permission'}), 403
    data = request.get_json() or {}
    content = data.get('message', '').strip()
    if not content:
        return jsonify({'error': 'Empty message'}), 400
    # 先保存用户消息
    user_msg = ChatMessage(session_id=session.id, content=content, sender='user')
    db.session.add(user_msg)
    db.session.commit()

    documents = Document.query.order_by(Document.priority.desc()).all()
    documents_context = "\n".join([f"文档: {doc.name}" for doc in documents[:5]])

    @stream_with_context
    def generate():
        # 先把用户消息告知前端（可选）
        yield f'event: user_message\ndata: {json.dumps(user_msg.to_dict(), ensure_ascii=False)}\n\n'
        accumulated = []
        for chunk in call_deepseek_api_stream(content, documents_context):
            if chunk.startswith('data:') and '"delta"' in chunk:
                # 追加
                try:
                    delta_json = json.loads(chunk[len('data:'):])
                    d = delta_json.get('delta')
                    if d:
                        accumulated.append(d)
                except Exception:
                    pass
            yield chunk
        # 完成后保存 AI 消息
        full_text = ''.join(accumulated)
        ai_msg = ChatMessage(session_id=session.id, content=full_text, sender='ai')
        if not session.title:
            session.title = content[:30]
        session.updated_at = datetime.utcnow()
        db.session.add(ai_msg)
        db.session.commit()
        yield f'event: saved\ndata: {json.dumps(ai_msg.to_dict(), ensure_ascii=False)}\n\n'

    headers = {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no'  # 关闭某些反向代理缓冲
    }
    return Response(generate(), headers=headers)

@app.route('/api/chat/history', methods=['GET'])
def get_chat_history():
    verify_jwt_in_request()
    current_user_id = get_jwt_identity()
    
    # 这里应该从数据库获取用户的聊天历史
    # 简化处理，返回空数组
    return jsonify([])

# 用户自服务接口
@app.route('/api/user/profile', methods=['GET', 'PUT'])
def user_profile():
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    user = db.session.get(User, uid)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    if request.method == 'GET':
        return jsonify(user.to_dict())
    data = request.get_json() or {}
    # 普通用户不能改用户名、用户类型
    user.display_name = data.get('displayName', user.display_name)
    user.email = data.get('email', user.email)
    db.session.commit()
    return jsonify({'message': 'Profile updated', 'user': user.to_dict()})

@app.route('/api/user/password', methods=['PUT'])
def change_password():
    verify_jwt_in_request()
    uid = int(get_jwt_identity())
    user = db.session.get(User, uid)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    data = request.get_json() or {}
    old_pwd = data.get('oldPassword')
    new_pwd = data.get('newPassword')
    if not old_pwd or not new_pwd:
        return jsonify({'error': 'Missing parameters'}), 400
    if not user.check_password(old_pwd):
        return jsonify({'error': 'Old password incorrect'}), 400
    user.set_password(new_pwd)
    db.session.commit()
    return jsonify({'message': 'Password updated'})

# 管理员用户管理路由
@app.route('/api/admin/users', methods=['GET'])
@admin_required
def get_users():
    users = User.query.all()
    return jsonify([user.to_dict() for user in users])

@app.route('/api/admin/users', methods=['POST'])
@admin_required
def create_user():
    data = request.get_json()
    
    if User.query.filter_by(username=data['username']).first():
        return jsonify({'error': 'Username already exists'}), 400
    
    user = User(
        username=data['username'],
        display_name=data['displayName'],
        email=data['email'],
        user_type=data['userType']
    )
    user.set_password(data['password'])
    
    db.session.add(user)
    db.session.commit()
    
    return jsonify(user.to_dict()), 201

@app.route('/api/admin/users/<int:user_id>', methods=['PUT'])
@admin_required
def update_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    data = request.get_json()
    
    user.display_name = data['displayName']
    user.email = data['email']
    user.user_type = data['userType']
    
    if data.get('password'):
        user.set_password(data['password'])
    
    db.session.commit()
    
    return jsonify(user.to_dict())

@app.route('/api/admin/users/<int:user_id>', methods=['DELETE'])
@admin_required
def delete_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    if user.username == 'admin':
        return jsonify({'error': 'Cannot delete admin user'}), 400
    
    db.session.delete(user)
    db.session.commit()
    
    return jsonify({'message': 'User deleted successfully'})

# 文档管理路由
@app.route('/api/admin/documents', methods=['GET'])
@admin_required
def get_documents():
    try:
        print("Attempting to fetch documents from database...")
        documents = Document.query.all()
        print(f"Found {len(documents)} documents")
        result = [doc.to_dict() for doc in documents]
        print(f"Serialized documents: {result}")
        return jsonify(result)
    except Exception as e:
        print(f"Error in get_documents: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 422

@app.route('/api/admin/documents', methods=['POST'])
@admin_required
def create_document():
    try:
        print(f"Request content type: {request.content_type}")
        print(f"Request files: {list(request.files.keys())}")
        print(f"Request form: {dict(request.form)}")
        print(f"Request JSON: {request.get_json() if request.is_json else 'Not JSON'}")
        
        if 'file' in request.files:
            # 文件上传
            file = request.files['file']
            print(f"File received: {file.filename}")
            if file.filename:
                original_name = secure_filename(file.filename)
                filename = original_name
                file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                # 避免同名覆盖：若存在，追加时间戳
                if os.path.exists(file_path):
                    name_root, ext = os.path.splitext(original_name)
                    ts = datetime.utcnow().strftime('%Y%m%d%H%M%S%f')
                    filename = f"{name_root}_{ts}{ext}"
                    file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                print(f"Saving file to: {file_path}")
                file.save(file_path)
                
                doc = Document(
                    name=request.form.get('name', filename) or filename,
                    type='file',
                    file_path=file_path,
                    priority=_safe_int(request.form.get('priority', 1), 1, 1, 10),
                    size=os.path.getsize(file_path)
                )
                print(f"Created file document: {doc.name}")
            else:
                return jsonify({'error': 'No file selected'}), 400
        else:
            # URL 添加 - 支持 JSON 和表单数据
            if request.is_json:
                data = request.get_json()
                name = data.get('name')
                url = data.get('url')
                priority = _safe_int(data.get('priority', 1), 1, 1, 10)
                print(f"JSON data: name={name}, url={url}, priority={priority}")
            else:
                name = request.form.get('name')
                url = request.form.get('url')
                priority = _safe_int(request.form.get('priority', 1), 1, 1, 10)
                print(f"Form data: name={name}, url={url}, priority={priority}")
            
            if not name or not url:
                return jsonify({'error': 'Name and URL are required'}), 400
            
            doc = Document(
                name=name,
                type='url',
                url=url,
                priority=priority
            )
            print(f"Created URL document: {doc.name}")
        
        print(f"Adding document to database...")
        db.session.add(doc)
        db.session.commit()
        print(f"Document saved successfully")
        
        return jsonify(doc.to_dict()), 201
    
    except Exception as e:
        print(f"Error in create_document: {str(e)}")
        import traceback
        traceback.print_exc()
        db.session.rollback()
        return jsonify({'error': str(e)}), 422

@app.route('/api/admin/documents/<int:doc_id>', methods=['DELETE'])
@admin_required
def delete_document(doc_id):
    doc = db.session.get(Document, doc_id)
    if not doc:
        return jsonify({'error': 'Document not found'}), 404
    
    if doc.type == 'file' and doc.file_path:
        try:
            os.remove(doc.file_path)
        except OSError:
            pass
    
    db.session.delete(doc)
    db.session.commit()
    
    return jsonify({'message': 'Document deleted successfully'})

# Token管理路由
@app.route('/api/admin/tokens', methods=['GET'])
@admin_required
def get_tokens():
    tokens = AIToken.query.all()
    return jsonify([token.to_dict() for token in tokens])

@app.route('/api/admin/tokens', methods=['POST'])
@admin_required
def create_token():
    data = request.get_json()
    
    token = AIToken(
        name=data['name'],
        token=data['token'],
        is_active=False
    )
    
    db.session.add(token)
    db.session.commit()
    
    return jsonify(token.to_dict()), 201

@app.route('/api/admin/tokens/<int:token_id>/status', methods=['PATCH'])
@admin_required
def update_token_status(token_id):
    data = request.get_json()
    token = db.session.get(AIToken, token_id)
    if not token:
        return jsonify({'error': 'Token not found'}), 404
    
    if data['isActive']:
        # 只能有一个活跃的token
        AIToken.query.update({'is_active': False})
        token.is_active = True
    else:
        token.is_active = False
    
    db.session.commit()
    
    return jsonify(token.to_dict())

@app.route('/api/admin/tokens/<int:token_id>', methods=['DELETE'])
@admin_required
def delete_token(token_id):
    token = db.session.get(AIToken, token_id)
    if not token:
        return jsonify({'error': 'Token not found'}), 404
    db.session.delete(token)
    db.session.commit()
    
    return jsonify({'message': 'Token deleted successfully'})

# 初始化数据库
def init_db():
    with app.app_context():
        try:
            print("Initializing database...")
            db.create_all()
            print("Database tables created successfully")
            
            # 创建默认管理员用户
            admin = User.query.filter_by(username='admin').first()
            if not admin:
                print("Creating default admin user...")
                admin = User(
                    username='admin',
                    display_name='系统管理员',
                    email='admin@example.com',
                    user_type='admin'
                )
                admin.set_password('admin')
                db.session.add(admin)
                db.session.commit()
                print("Default admin user created")
            else:
                print("Admin user already exists")
                
        except Exception as e:
            print(f"Error initializing database: {str(e)}")
            import traceback
            traceback.print_exc()

if __name__ == '__main__':
    init_db()
    # 根据环境变量决定运行模式
    flask_env = os.environ.get('FLASK_ENV', 'production')
    if flask_env == 'development':
        app.run(debug=True, host='0.0.0.0', port=5000)
    else:
        app.run(debug=False, host='0.0.0.0', port=5000)
