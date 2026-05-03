const dns = require('node:dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const express = require('express')
const app = express()
const cors = require('cors')
require('dotenv').config()
const mongoose = require('mongoose');
const { log } = require('node:console');

app.use(cors())
app.use(express.static('public'))
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html')
});

// establish users mongoDB: connection + Schema and Model establishment
mongoose.connect(process.env.DB_URI);
const userSchema = new mongoose.Schema({
  username:String,
  log:[{
    description:String,
    duration:Number,
    date:String,
    _id:false
  }]
});
const User = mongoose.model('User', userSchema);
// mongoDB established

const createUser = (done) => {}



// mount the urlencoded middleware
app.use(express.urlencoded({ extended: false }));

// Post POST /api/users
app.post('/api/users', async (req, res) => {
  // create new user
  try {
    const newUser = new User({username:req.body.username})
    const newDoc = await newUser.save();
    res.json({username:newDoc.username, _id: newDoc._id})
  } catch (err) {
    res.json({error: 'user creation failure'})
    console.error('db failure: user not saved!')
  }
});

// GET /api/users
app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({}, 'username _id')
    res.send(users)
  } catch (error) {
    res.json({error: 'db failure: users not retreived'})
  }
});

// POST /api/users/:_id/
app.post('/api/users/:_id/exercises', async (req, res) => {
  try {
    req.body.date = req.body.date || new Date(Date.now()).toISOString().split('T')[0];
    await User.updateOne({_id:req.params._id}, 
      {$push: {
        log:{
          description: req.body.description,
          duration: +req.body.duration, 
          date: req.body.date,
        }}})
    const [ userDoc ] = await User.find({_id: req.params._id}, '_id username');
    const exercise = userDoc.toObject()
    exercise.description =req.body.description;
    exercise.duration = +req.body.duration;
    exercise.date = req.body.date;
    res.send(exercise);
  } catch (err) {
    console.log(err)
    res.json({error: 'db failure: exercise not saved'})
  }
});

// GET /api/users/:_id/exercises
app.get('/api/users/:_id/logs', async (req, res) => {
  try {
    console.log(req.query.from, req.query.to, req.query.limit)
    req.query.from = req.query.from || "1900-01-01";
    req.query.to = req.query.to || "2300-12-31";
    req.query.limit = req.query.limit || 100;

    let [ doc ] = await User.find(
      { _id: req.params._id },
      {log:{
        $filter:{
          input:"$log", 
          as:"exercise", 
          cond:{
            $and:[
              {$lte:["$$exercise.date", req.query.to]}, 
              {$gte:["$$exercise.date", req.query.from]}
            ]
          }, 
          limit:parseInt(req.query.limit)}}}
      )
    let logs = doc.toObject();
    logs.count = logs.log.length;
    for (const exer of logs.log){
      exer.date = new Date(exer.date).toDateString();
    }
    res.send(logs)
  } catch (err) {
    console.log(err)
    res.json({error: 'db failure: exercises not retreived'})
  }
});


const listener = app.listen(process.env.PORT || 3000, () => {
  console.log('Your app is listening on port ' + listener.address().port)
})
